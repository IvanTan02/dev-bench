import { err, ok, type Result } from '@/lib/result';

/*
 * Our own JSON parser instead of JSON.parse:
 *  - numbers and strings keep their raw text, so 12345678901234567890 and "é" survive
 *    formatting, sorting and minifying exactly;
 *  - errors carry a position and a human message on every engine (WebKit's JSON.parse gives neither);
 *  - it is iterative, so deep nesting can't overflow the stack;
 *  - duplicate keys are kept and reported.
 */

export type JsonNode =
  | { kind: 'object'; entries: JsonEntry[] }
  | { kind: 'array'; items: JsonNode[] }
  | { kind: 'string'; raw: string }
  | { kind: 'number'; raw: string }
  | { kind: 'boolean'; value: boolean }
  | { kind: 'null' };

export interface JsonEntry {
  /** Decoded key (for display, paths and sorting). */
  key: string;
  /** Key exactly as written, including quotes and escapes. */
  rawKey: string;
  value: JsonNode;
}

export type ContainerNode = Extract<JsonNode, { kind: 'object' | 'array' }>;

export interface Parsed {
  root: JsonNode;
  /** Human-readable notes that don't stop parsing (duplicate keys). */
  warnings: string[];
}

const MAX_WARNINGS = 20;

/** 1-based line and column of a string offset. */
export function positionAt(text: string, offset: number): { line: number; column: number } {
  let line = 1;
  let lineStart = 0;
  for (let i = 0; i < offset && i < text.length; i++) {
    if (text.charCodeAt(i) === 10) {
      line++;
      lineStart = i + 1;
    }
  }
  return { line, column: offset - lineStart + 1 };
}

const isDigit = (c: number) => c >= 48 && c <= 57;
const isWs = (c: number) => c === 32 || c === 9 || c === 10 || c === 13;
const isWordChar = (c: string) => /[A-Za-z0-9_$]/.test(c);

/** A JS-style path segment: `.name` when it's a plain identifier, otherwise `["key"]`. */
export function keySegment(key: string): string {
  return /^[A-Za-z_$][A-Za-z0-9_$]*$/.test(key) ? `.${key}` : `[${JSON.stringify(key)}]`;
}

type Frame =
  | { kind: 'object'; node: Extract<JsonNode, { kind: 'object' }>; seen: Set<string>; path: string }
  | { kind: 'array'; node: Extract<JsonNode, { kind: 'array' }>; path: string };

class ParseError {
  readonly message: string;
  readonly offset: number;
  constructor(message: string, offset: number) {
    this.message = message;
    this.offset = offset;
  }
}

export function parseJson(input: string): Result<Parsed> {
  const text = input.charCodeAt(0) === 0xfeff ? input.slice(1) : input;
  const shift = text === input ? 0 : 1;
  try {
    return ok(parse(text));
  } catch (e) {
    if (!(e instanceof ParseError)) throw e;
    return err(e.message, positionAt(input, e.offset + shift));
  }
}

function parse(s: string): Parsed {
  const n = s.length;
  let i = 0;
  const warnings: string[] = [];
  const stack: Frame[] = [];
  const fail = (message: string, at = i): never => {
    throw new ParseError(message, at);
  };

  const skipWs = () => {
    while (i < n && isWs(s.charCodeAt(i))) i++;
  };

  const word = (from: number) => {
    let j = from;
    while (j < n && isWordChar(s.charAt(j))) j++;
    return s.slice(from, j);
  };

  const closerFor = (f: Frame | undefined) => (f?.kind === 'array' ? ']' : '}');

  const readString = (): string => {
    const start = i;
    i++; // opening quote
    while (i < n) {
      const c = s.charCodeAt(i);
      if (c === 34) {
        i++;
        return s.slice(start, i);
      }
      if (c === 92) {
        const e = s[i + 1];
        if (e === undefined) break;
        if (e === 'u') {
          if (!/^[0-9a-fA-F]{4}$/.test(s.slice(i + 2, i + 6)))
            fail('Invalid \\u escape. It needs four hex digits, like \\u00e9.');
          i += 6;
        } else if ('"\\/bfnrt'.includes(e)) i += 2;
        else fail(`Invalid escape \\${e}. Use \\", \\\\, \\/, \\b, \\f, \\n, \\r, \\t or \\uXXXX.`);
        continue;
      }
      if (c === 10 || c === 13) fail('Unterminated string. Add the closing ".', start);
      if (c < 0x20) fail('Tabs and control characters inside strings must be escaped, like \\t.');
      i++;
    }
    return fail('Unterminated string. Add the closing ".', start);
  };

  const readNumber = (): string => {
    const start = i;
    if (s[i] === '-') i++;
    if (s[i] === '0') {
      i++;
      if (isDigit(s.charCodeAt(i))) fail("Numbers can't have leading zeros.", start);
    } else if (isDigit(s.charCodeAt(i))) {
      while (isDigit(s.charCodeAt(i))) i++;
    } else {
      fail('Expected a digit after -.');
    }
    if (s[i] === '.') {
      i++;
      if (!isDigit(s.charCodeAt(i))) fail('Expected a digit after the decimal point.');
      while (isDigit(s.charCodeAt(i))) i++;
    }
    if (s[i] === 'e' || s[i] === 'E') {
      i++;
      if (s[i] === '+' || s[i] === '-') i++;
      if (!isDigit(s.charCodeAt(i))) fail('Expected a digit in the exponent.');
      while (isDigit(s.charCodeAt(i))) i++;
    }
    return s.slice(start, i);
  };

  /** Reads a value; containers are pushed on the stack and returned empty. */
  const readValue = (path: string): JsonNode => {
    skipWs();
    if (i >= n) {
      return stack.length
        ? fail(`Unexpected end of input. Missing ${closerFor(stack[stack.length - 1])}.`)
        : fail('Expected a JSON value.');
    }
    const c = s[i];
    if (c === '{') {
      i++;
      const node: JsonNode = { kind: 'object', entries: [] };
      stack.push({ kind: 'object', node, seen: new Set(), path });
      return node;
    }
    if (c === '[') {
      i++;
      const node: JsonNode = { kind: 'array', items: [] };
      stack.push({ kind: 'array', node, path });
      return node;
    }
    if (c === '"') return { kind: 'string', raw: readString() };
    if (c === '-' || isDigit(s.charCodeAt(i))) return { kind: 'number', raw: readNumber() };
    if (c === "'") return fail('Strings need double quotes, not single quotes.');
    if (c === '/') return fail("JSON doesn't allow comments.");
    if (c === '+') return fail("Numbers can't start with +.");
    if (c === '.') return fail('Numbers need a digit before the decimal point, like 0.5.');
    if (c === ']' || c === '}') {
      const prev = stack.length ? s.lastIndexOf(',', i) : -1;
      if (prev >= 0 && /^\s*$/.test(s.slice(prev + 1, i)))
        return fail(`Trailing comma. JSON doesn't allow a comma before ${c}.`, prev);
      return fail(`Expected a value before ${c}.`);
    }
    const w = word(i);
    if (w === 'true' || w === 'false') {
      i += w.length;
      return { kind: 'boolean', value: w === 'true' };
    }
    if (w === 'null') {
      i += 4;
      return { kind: 'null' };
    }
    if (/^(true|false|null)$/i.test(w)) return fail(`Use lowercase ${w.toLowerCase()}.`);
    if (/^(NaN|-?Infinity|undefined)$/.test(w))
      return fail(`${w} isn't valid JSON. Use null or a string.`);
    if (w) return fail(`Unexpected ${w}. Strings need double quotes.`);
    return fail(`Unexpected character ${c}.`);
  };

  /** Called after a value inside the top frame: expects , or the closer. Returns true if closed. */
  const afterValue = (): boolean => {
    skipWs();
    const f = stack[stack.length - 1];
    const close = closerFor(f);
    if (i >= n) fail(`Unexpected end of input. Missing ${close}.`);
    if (s[i] === ',') {
      i++;
      return false;
    }
    if (s[i] === close) {
      i++;
      stack.pop();
      return true;
    }
    if (s[i] === '/') fail("JSON doesn't allow comments.");
    const missingComma = s[i] === '"' || s[i] === '{' || s[i] === '[' || isDigit(s.charCodeAt(i));
    return fail(
      missingComma ? `Expected , or ${close}. Is a comma missing?` : `Expected , or ${close}.`,
    );
  };

  const root = readValue('$');
  // Drive the stack: each step reads one member of the innermost container.
  let justOpened = stack.length > 0;
  while (stack.length) {
    const f = stack[stack.length - 1]!;
    skipWs();
    if (justOpened && s[i] === closerFor(f)) {
      i++;
      stack.pop();
      justOpened = false;
      while (stack.length && afterValue()) {
        /* close every container that ends here */
      }
      continue;
    }
    let value: JsonNode;
    const depth = stack.length;
    if (f.kind === 'object') {
      if (i >= n) fail('Unexpected end of input. Missing }.');
      if (s[i] !== '"') {
        if (s[i] === '}')
          fail("Trailing comma. JSON doesn't allow a comma before }.", s.lastIndexOf(',', i));
        if (s[i] === "'") fail('Strings need double quotes, not single quotes.');
        if (s[i] === '/') fail("JSON doesn't allow comments.");
        const w = word(i);
        fail(w ? `Property names need double quotes, like "${w}".` : 'Expected a property name.');
      }
      const rawKey = readString();
      const key = JSON.parse(rawKey) as string;
      if (f.seen.has(key)) {
        if (warnings.length < MAX_WARNINGS)
          warnings.push(`Key "${key}" appears twice in ${f.path}. Most parsers keep the last one.`);
      } else f.seen.add(key);
      skipWs();
      if (s[i] !== ':') fail('Expected : after the property name.');
      i++;
      value = readValue(f.path + keySegment(key));
      f.node.entries.push({ key, rawKey, value });
    } else {
      value = readValue(`${f.path}[${f.node.items.length}]`);
      f.node.items.push(value);
    }
    if (stack.length > depth) {
      justOpened = true;
      continue;
    }
    justOpened = false;
    // Close as many containers as end here.
    while (stack.length && afterValue()) {
      /* keep closing */
    }
  }

  skipWs();
  if (i < n) {
    fail(
      s[i] === ','
        ? 'Unexpected , after the JSON value. Wrap multiple values in [ ].'
        : 'Unexpected text after the JSON value. Is there a second value or a stray character?',
    );
  }
  return { root, warnings };
}

// ---------- Formatting ----------

export type Indent = '2' | '4' | 'tab' | 'minify';

const INDENTS: Record<Indent, string> = { '2': '  ', '4': '    ', tab: '\t', minify: '' };

/** Child order for an object, sorted by key when asked. */
function order(node: Extract<JsonNode, { kind: 'object' }>, sortKeys: boolean): JsonEntry[] {
  if (!sortKeys) return node.entries;
  return [...node.entries].sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
}

function scalar(node: JsonNode): string {
  switch (node.kind) {
    case 'string':
    case 'number':
      return node.raw;
    case 'boolean':
      return node.value ? 'true' : 'false';
    case 'null':
      return 'null';
    default:
      return '';
  }
}

/** Iterative pretty-printer / minifier. Values are written exactly as they were typed. */
export function formatJson(root: JsonNode, indent: Indent, sortKeys = false): string {
  const unit = INDENTS[indent];
  const pretty = unit !== '';
  const pads: string[] = [''];
  const nl = (depth: number) => {
    if (!pretty) return '';
    while (pads.length <= depth) pads.push(pads[pads.length - 1] + unit);
    return '\n' + pads[depth];
  };
  const out: string[] = [];
  type F =
    | { open: 'object'; items: JsonEntry[]; i: number }
    | { open: 'array'; items: JsonNode[]; i: number };
  const stack: F[] = [];

  const write = (node: JsonNode) => {
    if (node.kind === 'object') {
      if (!node.entries.length) out.push('{}');
      else {
        out.push('{');
        stack.push({ open: 'object', items: order(node, sortKeys), i: 0 });
      }
    } else if (node.kind === 'array') {
      if (!node.items.length) out.push('[]');
      else {
        out.push('[');
        stack.push({ open: 'array', items: node.items, i: 0 });
      }
    } else out.push(scalar(node));
  };

  write(root);
  while (stack.length) {
    const f = stack[stack.length - 1]!;
    const depth = stack.length;
    if (f.i >= f.items.length) {
      stack.pop();
      out.push(nl(depth - 1) + (f.open === 'object' ? '}' : ']'));
      continue;
    }
    out.push((f.i > 0 ? ',' : '') + nl(depth));
    let child: JsonNode;
    if (f.open === 'object') {
      const e = f.items[f.i]!;
      out.push(e.rawKey + (pretty ? ': ' : ':'));
      child = e.value;
    } else child = f.items[f.i]!;
    f.i++;
    write(child);
  }
  return out.join('');
}

// ---------- Summary ----------

export interface Summary {
  /** "Object · 12 keys", "Array · 3 items", "String", … */
  shape: string;
  bytes: number;
}

const plural = (n: number, one: string, many: string) =>
  `${n.toLocaleString('en-US')} ${n === 1 ? one : many}`;

export function summarize(root: JsonNode, input: string): Summary {
  const bytes = new TextEncoder().encode(input).length;
  const shape =
    root.kind === 'object'
      ? `Object · ${plural(root.entries.length, 'key', 'keys')}`
      : root.kind === 'array'
        ? `Array · ${plural(root.items.length, 'item', 'items')}`
        : root.kind.charAt(0).toUpperCase() + root.kind.slice(1);
  return { shape, bytes };
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

// ---------- Everything the UI needs, in one call (also what the worker runs) ----------

export interface Analysis {
  root: JsonNode;
  output: string;
  warnings: string[];
  summary: Summary;
}

export function analyze(input: string, indent: Indent, sortKeys: boolean): Result<Analysis> {
  const parsed = parseJson(input);
  if (!parsed.ok) return parsed;
  const { root, warnings } = parsed.value;
  return ok({
    root,
    warnings,
    output: formatJson(root, indent, sortKeys),
    summary: summarize(root, input),
  });
}

// ---------- Tree helpers ----------

export interface TreeRow {
  /** JS-style path from the root, e.g. $.users[3].email — also the row's identity. */
  path: string;
  depth: number;
  /** Object key or array index shown before the value; undefined for the root. */
  label?: string;
  labelKind?: 'key' | 'index';
  node: JsonNode;
  /** For "Show more" rows: the container path and how many children are hidden. */
  more?: { parent: string; hidden: number };
}

/** Children of a container as (label, path, node), in display order. */
export function childrenOf(
  node: ContainerNode,
  path: string,
  sortKeys: boolean,
): { label: string; labelKind: 'key' | 'index'; path: string; node: JsonNode }[] {
  if (node.kind === 'array')
    return node.items.map((child, i) => ({
      label: String(i),
      labelKind: 'index' as const,
      path: `${path}[${i}]`,
      node: child,
    }));
  return order(node, sortKeys).map((e) => ({
    label: e.key,
    labelKind: 'key' as const,
    path: path + keySegment(e.key),
    node: e.value,
  }));
}

export const isContainer = (n: JsonNode): n is ContainerNode =>
  n.kind === 'object' || n.kind === 'array';

export const childCount = (n: ContainerNode) =>
  n.kind === 'object' ? n.entries.length : n.items.length;

/**
 * The rows a tree shows (a flat list, so it can be virtualized): open containers list their children (at most `limit(path)` each,
 * then a "Show more" row). Iterative, so deep documents are fine.
 */
export function visibleRows(
  root: JsonNode,
  isOpen: (path: string, depth: number) => boolean,
  sortKeys: boolean,
  limit: (path: string) => number,
): TreeRow[] {
  const rows: TreeRow[] = [];
  const stack: TreeRow[] = [{ path: '$', depth: 0, node: root }];
  while (stack.length) {
    const row = stack.pop()!;
    rows.push(row);
    if (row.more || !isContainer(row.node) || !isOpen(row.path, row.depth)) continue;
    const kids = childrenOf(row.node, row.path, sortKeys);
    const max = limit(row.path);
    const shown = kids.slice(0, max);
    const pending: TreeRow[] = shown.map((k) => ({
      path: k.path,
      depth: row.depth + 1,
      label: k.label,
      labelKind: k.labelKind,
      node: k.node,
    }));
    if (kids.length > max)
      pending.push({
        path: `${row.path}#more`,
        depth: row.depth + 1,
        node: row.node,
        more: { parent: row.path, hidden: kids.length - max },
      });
    for (let k = pending.length - 1; k >= 0; k--) stack.push(pending[k]!);
  }
  return rows;
}

/** Short preview of a value for the tree: strings decoded, containers as {n} / [n]. */
export function preview(node: JsonNode): string {
  switch (node.kind) {
    case 'object':
      return `{${node.entries.length}}`;
    case 'array':
      return `[${node.items.length}]`;
    case 'string':
      return node.raw;
    default:
      return scalar(node);
  }
}

/** Paths of every container down to `depth` levels (for the initial expansion). */
export function pathsToDepth(root: JsonNode, depth: number, sortKeys: boolean): string[] {
  const out: string[] = [];
  const stack: { path: string; node: JsonNode; d: number }[] = [{ path: '$', node: root, d: 0 }];
  while (stack.length) {
    const { path, node, d } = stack.pop()!;
    if (!isContainer(node) || d >= depth) continue;
    out.push(path);
    for (const k of childrenOf(node, path, sortKeys))
      stack.push({ path: k.path, node: k.node, d: d + 1 });
  }
  return out;
}

/** Serialises one node (for copying a subtree's value). */
export function nodeText(node: JsonNode, indent: Indent): string {
  return formatJson(node, indent);
}

// ---------- Find in the tree ----------

export interface RowMatch {
  row: number;
  field: 'label' | 'value';
  offset: number;
}

/** Case-insensitive matches in each row's label and value preview, in display order. */
export function findInRows(rows: readonly TreeRow[], query: string, limit = 10_000): RowMatch[] {
  const q = query.toLowerCase();
  const out: RowMatch[] = [];
  if (!q) return out;
  rows.forEach((r, row) => {
    if (r.more) return;
    for (const field of ['label', 'value'] as const) {
      const text = (field === 'label' ? (r.label ?? '') : preview(r.node)).toLowerCase();
      for (
        let i = text.indexOf(q);
        i !== -1 && out.length < limit;
        i = text.indexOf(q, i + q.length)
      )
        out.push({ row, field, offset: i });
    }
  });
  return out;
}
