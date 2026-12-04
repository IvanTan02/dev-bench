import { describe, expect, it } from 'vitest';
import { parseJson, type JsonNode } from './logic';
import {
  ancestors,
  applyView,
  buildTable,
  findArrays,
  matchesFilter,
  nodeAt,
  parseFilter,
  parsePath,
  rowsToJson,
  INDEX_COLUMN,
  VALUE_COLUMN,
} from './tableLogic';

const parse = (s: string): JsonNode => {
  const r = parseJson(s);
  if (!r.ok) throw new Error(r.error);
  return r.value.root;
};
const arr = (s: string) => {
  const n = parse(s);
  if (n.kind !== 'array') throw new Error('not an array');
  return n;
};

const USERS = arr(`[
  {"id": 3, "name": "Cy", "tags": ["a"], "age": 40},
  {"id": 1, "name": "ada", "email": null},
  {"id": 12345678901234567890, "name": "Bo", "age": 9, "email": "bo@x.io"}
]`);

describe('buildTable', () => {
  it('unions keys in first-seen order and adds an index column', () => {
    const t = buildTable(USERS, '$');
    expect(t.columns).toEqual([INDEX_COLUMN, 'id', 'name', 'tags', 'age', 'email']);
    expect(t.rows[2]!.cells.id).toEqual({ kind: 'number', text: '12345678901234567890' });
    expect(t.rows[1]!.cells.age).toBeUndefined();
    expect(t.rows[1]!.cells.email).toEqual({ kind: 'null', text: 'null' });
  });

  it('shows nested values as compact JSON with a path to open', () => {
    const t = buildTable(USERS, '$.users');
    expect(t.rows[0]!.cells.tags).toEqual({
      kind: 'array',
      text: '["a"]',
      path: '$.users[0].tags',
    });
  });

  it('puts non-object items in a value column', () => {
    const t = buildTable(arr('[1, "x", {"a": true}]'), '$');
    expect(t.columns).toEqual([INDEX_COLUMN, VALUE_COLUMN, 'a']);
    expect(t.rows[1]!.cells[VALUE_COLUMN]!.text).toBe('x');
  });

  it('decodes strings for display', () => {
    expect(buildTable(arr('["\\u00e9"]'), '$').rows[0]!.cells[VALUE_COLUMN]!.text).toBe('é');
  });
});

describe('filters', () => {
  it('parses the filter syntax', () => {
    expect(parseFilter('  ')).toBeNull();
    expect(parseFilter('bo')).toEqual({ op: 'contains', value: 'bo' });
    expect(parseFilter('=Bo')).toEqual({ op: 'equals', value: 'Bo' });
    expect(parseFilter('> 10')).toEqual({ op: 'gt', value: '10' });
    expect(parseFilter('<10')).toEqual({ op: 'lt', value: '10' });
    expect(parseFilter('=')).toEqual({ op: 'empty', value: '' });
    expect(parseFilter('!=')).toEqual({ op: 'notEmpty', value: '' });
  });

  it('compares numbers numerically and text naturally', () => {
    const num = { kind: 'number' as const, text: '9' };
    expect(matchesFilter(num, { op: 'gt', value: '10' })).toBe(false);
    expect(matchesFilter(num, { op: 'lt', value: '10' })).toBe(true);
    expect(matchesFilter({ kind: 'string', text: 'b' }, { op: 'gt', value: 'a' })).toBe(true);
    expect(matchesFilter({ kind: 'null', text: 'null' }, { op: 'gt', value: '0' })).toBe(false);
    expect(matchesFilter(undefined, { op: 'contains', value: 'x' })).toBe(false);
  });

  it('treats missing, null, "" and empty containers as empty', () => {
    const t = buildTable(arr('[{"a": null}, {"a": ""}, {"a": []}, {}, {"a": 0}]'), '$');
    const empty = applyView(t, { search: '', filters: { a: '=' }, sort: null });
    expect(empty.map((r) => r.index)).toEqual([0, 1, 2, 3]);
    const notEmpty = applyView(t, { search: '', filters: { a: '!=' }, sort: null });
    expect(notEmpty.map((r) => r.index)).toEqual([4]);
  });
});

describe('applyView', () => {
  const t = buildTable(USERS, '$');

  it('searches every column, case-insensitively', () => {
    expect(applyView(t, { search: 'BO', filters: {}, sort: null }).map((r) => r.index)).toEqual([
      2,
    ]);
  });

  it('combines filters', () => {
    const rows = applyView(t, { search: '', filters: { age: '>5', name: 'c' }, sort: null });
    expect(rows.map((r) => r.index)).toEqual([0]);
  });

  it('sorts numbers numerically, text naturally, missing and null last', () => {
    const byId = applyView(t, { search: '', filters: {}, sort: { column: 'id', dir: 'asc' } });
    expect(byId.map((r) => r.index)).toEqual([1, 0, 2]);
    const byName = applyView(t, { search: '', filters: {}, sort: { column: 'name', dir: 'desc' } });
    expect(byName.map((r) => r.index)).toEqual([0, 2, 1]);
    const byAge = applyView(t, { search: '', filters: {}, sort: { column: 'age', dir: 'desc' } });
    expect(byAge.map((r) => r.index)).toEqual([0, 2, 1]);
    const byEmail = applyView(t, {
      search: '',
      filters: {},
      sort: { column: 'email', dir: 'asc' },
    });
    expect(byEmail.map((r) => r.index)).toEqual([2, 1, 0]);
  });

  it('copies rows as JSON with values kept exactly', () => {
    const rows = applyView(t, { search: 'bo', filters: {}, sort: null });
    expect(rowsToJson(rows)).toBe(
      '[\n  {\n    "id": 12345678901234567890,\n    "name": "Bo",\n    "age": 9,\n    "email": "bo@x.io"\n  }\n]',
    );
    expect(rowsToJson([])).toBe('[]');
  });
});

describe('paths', () => {
  const doc = parse('{"data": {"users": [{"tags": ["x"]}], "a b": [1]}, "list": []}');

  it('finds arrays, shallowest first', () => {
    expect(findArrays(doc)).toEqual([
      { path: '$.list', length: 0 },
      { path: '$.data.users', length: 1 },
      { path: '$.data["a b"]', length: 1 },
      { path: '$.data.users[0].tags', length: 1 },
    ]);
    expect(findArrays(parse('[1]'))).toEqual([{ path: '$', length: 1 }]);
  });

  it('parses and resolves paths', () => {
    expect(parsePath('$.data["a b"][0]')).toEqual(['data', 'a b', 0]);
    expect(parsePath('$')).toEqual([]);
    expect(parsePath('data')).toBeNull();
    expect(parsePath('$.x[oops]')).toBeNull();
    expect(nodeAt(doc, '$.data["a b"][0]')).toEqual({ kind: 'number', raw: '1' });
    expect(nodeAt(doc, '$.missing')).toBeNull();
    expect(nodeAt(parse('{"a":1,"a":2}'), '$.a')).toEqual({ kind: 'number', raw: '2' });
  });

  it('lists ancestors', () => {
    expect(ancestors('$.data.users[0].tags')).toEqual([
      '$',
      '$.data',
      '$.data.users',
      '$.data.users[0]',
    ]);
  });
});
