import { describe, expect, it } from 'vitest';
import {
  analyze,
  formatBytes,
  findInRows,
  formatJson,
  parseJson,
  pathsToDepth,
  positionAt,
  preview,
  summarize,
  visibleRows,
  type Indent,
} from './logic';

const fmt = (input: string, indent: Indent = '2', sortKeys = false) => {
  const r = parseJson(input);
  if (!r.ok) throw new Error(r.error);
  return formatJson(r.value.root, indent, sortKeys);
};

const error = (input: string) => {
  const r = parseJson(input);
  if (r.ok) throw new Error('expected an error');
  return { message: r.error, line: r.line, column: r.column };
};

describe('parse + format', () => {
  it('pretty-prints with 2, 4 and tab indents', () => {
    const src = '{"a":1,"b":[true,null,"x"],"c":{}}';
    expect(fmt(src)).toBe(
      '{\n  "a": 1,\n  "b": [\n    true,\n    null,\n    "x"\n  ],\n  "c": {}\n}',
    );
    expect(fmt(src, '4')).toContain('\n    "a": 1');
    expect(fmt(src, 'tab')).toContain('\n\t"a": 1');
  });

  it('minifies', () => {
    expect(fmt('{ "a" : [ 1 , 2 ] ,\n "b" : { } }', 'minify')).toBe('{"a":[1,2],"b":{}}');
  });

  it('keeps big numbers and number spelling exactly', () => {
    const src = '{"id":12345678901234567890,"f":1.50,"e":1E+3,"n":-0}';
    expect(fmt(src, 'minify')).toBe(src);
  });

  it('keeps string escapes as written', () => {
    expect(fmt('["\\u00e9","\\/","a\\"b"]', 'minify')).toBe('["\\u00e9","\\/","a\\"b"]');
  });

  it('sorts keys recursively, leaving array order alone', () => {
    expect(fmt('{"b":1,"a":{"d":[3,1],"c":2}}', 'minify', true)).toBe(
      '{"a":{"c":2,"d":[3,1]},"b":1}',
    );
  });

  it('handles scalars, empty containers and nested closes at the root', () => {
    expect(fmt('  "hi" ')).toBe('"hi"');
    expect(fmt('[]')).toBe('[]');
    expect(fmt('[[[]]]', 'minify')).toBe('[[[]]]');
    expect(fmt('{"a":{"b":{}}}', 'minify')).toBe('{"a":{"b":{}}}');
    expect(fmt('[{},[],{"a":[]}]', 'minify')).toBe('[{},[],{"a":[]}]');
  });

  it('ignores a byte-order mark', () => {
    expect(fmt('﻿{"a":1}', 'minify')).toBe('{"a":1}');
  });

  it('parses very deep nesting without overflowing the stack', () => {
    const depth = 20_000;
    const src = '['.repeat(depth) + ']'.repeat(depth);
    expect(fmt(src, 'minify')).toBe(src);
  });

  it('round-trips a document that JSON.parse agrees with', () => {
    const doc = { users: [{ id: 1, name: 'Ada', tags: ['a', 'b'], meta: null, ok: true }] };
    expect(JSON.parse(fmt(JSON.stringify(doc), '4'))).toEqual(doc);
  });

  it('warns about duplicate keys but keeps both', () => {
    const r = parseJson('{"user":{"id":1,"id":2}}');
    expect(r.ok && r.value.warnings).toEqual([
      'Key "id" appears twice in $.user. Most parsers keep the last one.',
    ]);
    expect(fmt('{"id":1,"id":2}', 'minify')).toBe('{"id":1,"id":2}');
  });
});

describe('errors', () => {
  it.each([
    ['{"a": 1,}', "Trailing comma. JSON doesn't allow a comma before }.", 1, 8],
    ['[1, 2,]', "Trailing comma. JSON doesn't allow a comma before ].", 1, 6],
    ['{a: 1}', 'Property names need double quotes, like "a".', 1, 2],
    ["{'a': 1}", 'Strings need double quotes, not single quotes.', 1, 2],
    ['// note\n{}', "JSON doesn't allow comments.", 1, 1],
    ['{"a": 1', 'Unexpected end of input. Missing }.', 1, 8],
    ['[1, 2', 'Unexpected end of input. Missing ].', 1, 6],
    ['NaN', "NaN isn't valid JSON. Use null or a string.", 1, 1],
    ['[undefined]', "undefined isn't valid JSON. Use null or a string.", 1, 2],
    ['True', 'Use lowercase true.', 1, 1],
    ['{"a" 1}', 'Expected : after the property name.', 1, 6],
    ['{"a":1 "b":2}', 'Expected , or }. Is a comma missing?', 1, 8],
    ['[1 2]', 'Expected , or ]. Is a comma missing?', 1, 4],
    [
      '{} {}',
      'Unexpected text after the JSON value. Is there a second value or a stray character?',
      1,
      4,
    ],
    ['012', "Numbers can't have leading zeros.", 1, 1],
    ['+1', "Numbers can't start with +.", 1, 1],
    ['.5', 'Numbers need a digit before the decimal point, like 0.5.', 1, 1],
    ['1.', 'Expected a digit after the decimal point.', 1, 3],
    ['"abc', 'Unterminated string. Add the closing ".', 1, 1],
    ['"a\\x"', 'Invalid escape \\x. Use \\", \\\\, \\/, \\b, \\f, \\n, \\r, \\t or \\uXXXX.', 1, 3],
    ['"\\u12"', 'Invalid \\u escape. It needs four hex digits, like \\u00e9.', 1, 2],
    ['"a\tb"', 'Tabs and control characters inside strings must be escaped, like \\t.', 1, 3],
    ['', 'Expected a JSON value.', 1, 1],
  ])('%j → %s', (input, message, line, column) => {
    expect(error(input)).toEqual({ message, line, column });
  });

  it('points a trailing comma at the comma, even on an earlier line', () => {
    expect(error('{\n  "a": 1,\n}')).toMatchObject({ line: 2, column: 9 });
  });

  it('reports line and column on later lines', () => {
    expect(error('{\n  "a": 1,\n  "b": ,\n}')).toMatchObject({ line: 3, column: 8 });
  });
});

describe('positionAt', () => {
  it('is 1-based', () => {
    expect(positionAt('ab\ncd', 0)).toEqual({ line: 1, column: 1 });
    expect(positionAt('ab\ncd', 4)).toEqual({ line: 2, column: 2 });
  });
});

describe('summary', () => {
  it('describes the root and size', () => {
    const r = parseJson('{"a":1,"b":2}');
    expect(r.ok && summarize(r.value.root, '{"a":1,"b":2}')).toEqual({
      shape: 'Object · 2 keys',
      bytes: 13,
    });
    const arr = parseJson('[1]');
    expect(arr.ok && summarize(arr.value.root, '[1]').shape).toBe('Array · 1 item');
    expect(summarize({ kind: 'null' }, 'null').shape).toBe('Null');
    expect(summarize({ kind: 'string', raw: '"é"' }, '"é"').bytes).toBe(4);
  });

  it('formats byte sizes', () => {
    expect(formatBytes(512)).toBe('512 B');
    expect(formatBytes(2048)).toBe('2.0 KB');
    expect(formatBytes(5 * 1024 * 1024)).toBe('5.0 MB');
  });

  it('analyze returns output, warnings and summary together', () => {
    const r = analyze('{"b":1,"a":2}', 'minify', true);
    expect(r.ok && r.value.output).toBe('{"a":2,"b":1}');
    expect(analyze('{', '2', false).ok).toBe(false);
  });
});

describe('tree rows', () => {
  const doc = (() => {
    const r = parseJson('{"users":[{"id":1,"e-mail":"a@b.c"},{"id":2}],"n":null}');
    if (!r.ok) throw new Error(r.error);
    return r.value.root;
  })();

  it('lists expanded containers with JS-style paths', () => {
    const rows = visibleRows(
      doc,
      (p) => ['$', '$.users', '$.users[0]'].includes(p),
      false,
      () => 100,
    );
    expect(rows.map((r) => r.path)).toEqual([
      '$',
      '$.users',
      '$.users[0]',
      '$.users[0].id',
      '$.users[0]["e-mail"]',
      '$.users[1]',
      '$.n',
    ]);
    expect(rows[2]).toMatchObject({ depth: 2, label: '0', labelKind: 'index' });
  });

  it('adds a "show more" row past the limit', () => {
    const rows = visibleRows(
      doc,
      (p) => p === '$' || p === '$.users',
      false,
      (p) => (p === '$.users' ? 1 : 100),
    );
    expect(rows.find((r) => r.more)).toMatchObject({ more: { parent: '$.users', hidden: 1 } });
  });

  it('opens by depth', () => {
    const rows = visibleRows(
      doc,
      (_p, depth) => depth < 1,
      false,
      () => 100,
    );
    expect(rows.map((r) => r.path)).toEqual(['$', '$.users', '$.n']);
  });

  it('finds matches in labels and values', () => {
    const rows = visibleRows(
      doc,
      () => true,
      false,
      () => 100,
    );
    const m = findInRows(rows, 'ID');
    expect(m).toHaveLength(2);
    expect(m[0]).toMatchObject({ field: 'label', offset: 0 });
    expect(findInRows(rows, 'a@b')).toEqual([
      { row: rows.findIndex((r) => r.label === 'e-mail'), field: 'value', offset: 1 },
    ]);
    expect(findInRows(rows, '')).toEqual([]);
  });

  it('previews values', () => {
    expect(preview(doc)).toBe('{2}');
    expect(preview({ kind: 'number', raw: '1e3' })).toBe('1e3');
  });

  it('collects container paths to a depth', () => {
    expect(pathsToDepth(doc, 2, false).sort()).toEqual(['$', '$.users']);
  });
});
