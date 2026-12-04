import { formatJson, keySegment, type JsonNode } from './logic';

/*
 * Pure table logic for the JSON table view (same rules as logic.ts: no React/DOM, deterministic).
 * An array becomes rows; the union of its objects' keys becomes columns.
 */

export const INDEX_COLUMN = '#';
/** Column for array items that aren't objects (numbers, strings, nested arrays…). */
export const VALUE_COLUMN = '(value)';

export interface Cell {
  /** What the cell shows and what search / filters match. Missing keys are undefined. */
  text?: string;
  kind: JsonNode['kind'] | 'missing';
  /** Present for objects and arrays: the value to open in the tree. */
  path?: string;
}

export interface TableRow {
  /** Index in the source array. */
  index: number;
  node: JsonNode;
  cells: Record<string, Cell>;
}

export interface Table {
  columns: string[];
  rows: TableRow[];
}

const PREVIEW_MAX = 200;

function cellOf(node: JsonNode, path: string): Cell {
  switch (node.kind) {
    case 'string':
      return { kind: 'string', text: JSON.parse(node.raw) as string };
    case 'number':
      return { kind: 'number', text: node.raw };
    case 'boolean':
      return { kind: 'boolean', text: node.value ? 'true' : 'false' };
    case 'null':
      return { kind: 'null', text: 'null' };
    default: {
      const json = formatJson(node, 'minify');
      return {
        kind: node.kind,
        text: json.length > PREVIEW_MAX ? json.slice(0, PREVIEW_MAX - 1) + '…' : json,
        path,
      };
    }
  }
}

/** Builds the table for the array at `path`. Columns keep first-seen key order. */
export function buildTable(array: Extract<JsonNode, { kind: 'array' }>, path: string): Table {
  const keys = new Set<string>();
  let hasScalars = false;
  const rows = array.items.map((node, index): TableRow => {
    const itemPath = `${path}[${index}]`;
    const cells: Record<string, Cell> = {
      [INDEX_COLUMN]: { kind: 'number', text: String(index) },
    };
    if (node.kind === 'object') {
      for (const e of node.entries) {
        keys.add(e.key);
        cells[e.key] = cellOf(e.value, itemPath + keySegment(e.key));
      }
    } else {
      hasScalars = true;
      cells[VALUE_COLUMN] = cellOf(node, itemPath);
    }
    return { index, node, cells };
  });
  return {
    columns: [INDEX_COLUMN, ...(hasScalars ? [VALUE_COLUMN] : []), ...keys],
    rows,
  };
}

// ---------- Filters ----------

export type FilterOp = 'contains' | 'equals' | 'gt' | 'lt' | 'empty' | 'notEmpty';
export interface Filter {
  op: FilterOp;
  value: string;
}

/**
 * Filter syntax typed in a column's filter box:
 *   abc → contains · =abc → equals · >10 / <10 → greater / less · = → is empty · != → not empty
 */
export function parseFilter(text: string): Filter | null {
  const t = text.trim();
  if (!t) return null;
  if (t === '=') return { op: 'empty', value: '' };
  if (t === '!=') return { op: 'notEmpty', value: '' };
  if (t.startsWith('>')) return { op: 'gt', value: t.slice(1).trim() };
  if (t.startsWith('<')) return { op: 'lt', value: t.slice(1).trim() };
  if (t.startsWith('=')) return { op: 'equals', value: t.slice(1).trim() };
  return { op: 'contains', value: t };
}

const isEmptyCell = (c: Cell | undefined) =>
  !c ||
  c.kind === 'missing' ||
  c.kind === 'null' ||
  c.text === '' ||
  c.text === '[]' ||
  c.text === '{}';

function compare(a: string, b: string): number {
  const x = Number(a);
  const y = Number(b);
  if (a.trim() !== '' && b.trim() !== '' && Number.isFinite(x) && Number.isFinite(y)) return x - y;
  return a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
}

export function matchesFilter(cell: Cell | undefined, f: Filter): boolean {
  if (f.op === 'empty') return isEmptyCell(cell);
  if (f.op === 'notEmpty') return !isEmptyCell(cell);
  if (!cell || cell.text === undefined) return false;
  const text = cell.text;
  switch (f.op) {
    case 'contains':
      return text.toLowerCase().includes(f.value.toLowerCase());
    case 'equals':
      return text.toLowerCase() === f.value.toLowerCase();
    case 'gt':
      return f.value !== '' && cell.kind !== 'null' && compare(text, f.value) > 0;
    case 'lt':
      return f.value !== '' && cell.kind !== 'null' && compare(text, f.value) < 0;
  }
}

// ---------- Sort ----------

export interface Sort {
  column: string;
  dir: 'asc' | 'desc';
}

/** Numbers numerically, text naturally; missing and null always last. Stable. */
export function sortTableRows(rows: readonly TableRow[], sort: Sort): TableRow[] {
  const d = sort.dir === 'asc' ? 1 : -1;
  const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });
  const rank = (c: Cell | undefined) =>
    !c || c.kind === 'missing' ? 2 : c.kind === 'null' ? 1 : 0;
  return rows
    .map((row, i) => ({ row, i, c: row.cells[sort.column] }))
    .sort((a, b) => {
      const ra = rank(a.c);
      const rb = rank(b.c);
      if (ra || rb) return ra - rb || a.i - b.i;
      const x = a.c!;
      const y = b.c!;
      const c =
        x.kind === 'number' && y.kind === 'number'
          ? Number(x.text) - Number(y.text)
          : collator.compare(x.text ?? '', y.text ?? '');
      return c === 0 ? a.i - b.i : c * d;
    })
    .map((e) => e.row);
}

// ---------- Everything together ----------

export interface ViewOptions {
  search: string;
  filters: Readonly<Record<string, string>>;
  sort: Sort | null;
}

/** Rows after global search, column filters and sorting. */
export function applyView(table: Table, { search, filters, sort }: ViewOptions): TableRow[] {
  const active = Object.entries(filters)
    .map(([column, text]) => [column, parseFilter(text)] as const)
    .filter((e): e is readonly [string, Filter] => e[1] !== null);
  const q = search.trim().toLowerCase();
  const out = table.rows.filter(
    (r) =>
      active.every(([col, f]) => matchesFilter(r.cells[col], f)) &&
      (!q ||
        table.columns.some((col) =>
          col === INDEX_COLUMN ? false : (r.cells[col]?.text ?? '').toLowerCase().includes(q),
        )),
  );
  return sort ? sortTableRows(out, sort) : out;
}

/** The rows' original values as a JSON array, exactly as written in the input. */
export function rowsToJson(rows: readonly TableRow[]): string {
  return formatJson({ kind: 'array', items: rows.map((r) => r.node) }, '2');
}

// ---------- Choosing the array ----------

export interface ArrayInfo {
  path: string;
  length: number;
}

/** Arrays in the document (breadth-first, so the shallowest come first). */
export function findArrays(root: JsonNode, maxDepth = 4, limit = 50): ArrayInfo[] {
  const out: ArrayInfo[] = [];
  const queue: { node: JsonNode; path: string; depth: number }[] = [
    { node: root, path: '$', depth: 0 },
  ];
  for (let q = 0; q < queue.length && out.length < limit; q++) {
    const { node, path, depth } = queue[q]!;
    if (node.kind === 'array') {
      out.push({ path, length: node.items.length });
      // Look inside the first item only: arrays of records repeat the same shape.
      const first = node.items[0];
      if (first && depth < maxDepth)
        queue.push({ node: first, path: `${path}[0]`, depth: depth + 1 });
    } else if (node.kind === 'object' && depth < maxDepth) {
      for (const e of node.entries)
        queue.push({ node: e.value, path: path + keySegment(e.key), depth: depth + 1 });
    }
  }
  return out;
}

/** Splits `$.a["b c"][2]` into ['a', 'b c', 2]. Returns null if the path isn't one we write. */
export function parsePath(path: string): (string | number)[] | null {
  if (!path.startsWith('$')) return null;
  const out: (string | number)[] = [];
  const re = /\.([A-Za-z_$][A-Za-z0-9_$]*)|\[(\d+)\]|\[("(?:[^"\\]|\\.)*")\]/y;
  re.lastIndex = 1;
  while (re.lastIndex < path.length) {
    const m = re.exec(path);
    if (!m) return null;
    if (m[1] !== undefined) out.push(m[1]);
    else if (m[2] !== undefined) out.push(Number(m[2]));
    else out.push(JSON.parse(m[3]!) as string);
  }
  return out;
}

/** The node at a path, or null. With duplicate keys, the last one wins (like most parsers). */
export function nodeAt(root: JsonNode, path: string): JsonNode | null {
  const segs = parsePath(path);
  if (!segs) return null;
  let node: JsonNode | undefined = root;
  for (const s of segs) {
    if (!node) return null;
    if (typeof s === 'number') node = node.kind === 'array' ? node.items[s] : undefined;
    else
      node = node.kind === 'object' ? node.entries.findLast((e) => e.key === s)?.value : undefined;
  }
  return node ?? null;
}

/** Paths of every ancestor container of `path` (to open the tree down to it). */
export function ancestors(path: string): string[] {
  const segs = parsePath(path);
  if (!segs) return [];
  const out = ['$'];
  let p = '$';
  for (const s of segs.slice(0, -1)) {
    p += typeof s === 'number' ? `[${s}]` : keySegment(s);
    out.push(p);
  }
  return out;
}

// ---------- Export ----------

export type ExportFormat = 'csv' | 'tsv';

/** A cell's full value for export (no preview truncation). Missing and null are empty. */
function exportValue(item: JsonNode, column: string): { text: string; isString: boolean } {
  let node: JsonNode | undefined;
  if (column === VALUE_COLUMN) node = item.kind === 'object' ? undefined : item;
  else if (item.kind === 'object') node = item.entries.findLast((e) => e.key === column)?.value;
  if (!node || node.kind === 'null') return { text: '', isString: false };
  switch (node.kind) {
    case 'string':
      return { text: JSON.parse(node.raw) as string, isString: true };
    case 'number':
      return { text: node.raw, isString: false };
    case 'boolean':
      return { text: node.value ? 'true' : 'false', isString: false };
    default:
      return { text: formatJson(node, 'minify'), isString: false };
  }
}

/**
 * Text that a spreadsheet would run as a formula (= + - @, or a leading tab / CR) gets a leading
 * apostrophe, the usual guard against CSV formula injection. Spreadsheets hide the apostrophe.
 */
const FORMULA_START = /^[=+\-@\t\r]/;

function field(text: string, delimiter: string): string {
  const needsQuotes =
    text.includes(delimiter) ||
    text.includes('"') ||
    text.includes('\n') ||
    text.includes('\r') ||
    text !== text.trim();
  return needsQuotes ? `"${text.replaceAll('"', '""')}"` : text;
}

/**
 * The rows as CSV (RFC 4180: commas, CRLF) or TSV (tabs, LF; pastes straight into a spreadsheet).
 * Columns as shown, without the # index. Numbers are written exactly as in the input.
 */
export function toDelimited(table: Table, rows: readonly TableRow[], format: ExportFormat): string {
  const delimiter = format === 'csv' ? ',' : '\t';
  const newline = format === 'csv' ? '\r\n' : '\n';
  const columns = table.columns.filter((c) => c !== INDEX_COLUMN);
  const lines = [columns.map((c) => field(c, delimiter)).join(delimiter)];
  for (const r of rows) {
    lines.push(
      columns
        .map((c) => {
          const { text, isString } = exportValue(r.node, c);
          return field(isString && FORMULA_START.test(text) ? `'${text}` : text, delimiter);
        })
        .join(delimiter),
    );
  }
  return lines.join(newline) + newline;
}

/** A file name for the export, from the array's path: $.data.users → users.csv */
export function exportFileName(path: string, format: ExportFormat): string {
  const segs = parsePath(path) ?? [];
  const last = [...segs].reverse().find((s): s is string => typeof s === 'string');
  const base = (last ?? 'rows').replace(/[^\w.-]+/g, '-').replace(/^-+|-+$/g, '') || 'rows';
  return `${base}.${format}`;
}
