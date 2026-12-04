# Tool spec: JSON

- **id:** `json`
- **Category:** data
- **Icon:** `Braces` (from `lucide-react`)
- **Keywords (⌘K):** json, format, prettify, beautify, minify, validate, lint, sort keys, tree, table, path, jsonpath
- **Target release:** v0.1 (shipped in two PRs: **A** core, **B** table view)

## Purpose and users

Make a JSON blob from an API response, log line or config readable, check it's valid, and find the value you need: by tree, by path, or as a table when it's an array of records.

## Inputs

- One editor (CodeMirror 6 with JSON highlighting). Paste, type, or drop a `.json` file.
- Leading/trailing whitespace and a UTF-8 BOM are ignored.
- Strict JSON (RFC 8259). No comments or trailing commas in v0.1. They're reported as errors that name the problem (see edge cases).

## Outputs

One output pane with a view switch: **Formatted · Tree · Table**.

- **Formatted:** the JSON re-indented (or minified), read-only editor, copyable. ⌘⇧C copies it.
- **Tree:** collapsible nodes with type-coloured values and child counts (`{3}`, `[120]`). Clicking a node copies its path (`$.users[3].email`), with a toast. Expand all / Collapse all.
- **Table** (PR B): rows from an array. The array is chosen in the **Rows from** picker (every array in the document, shallowest first), by selecting an array in the Tree, or defaults to the root array or the first one found.
  - Columns are an index (`#`) plus the union of the objects' keys in first-seen order; non-object items go in a `(value)` column. Missing keys are blank; `null` is shown in italics.
  - Nested objects/arrays show as compact JSON; clicking one opens the Tree there (ancestors opened, row selected and centred).
  - **Search rows** matches every column and highlights matches. In Table view, ⌘F focuses this box instead of opening the find bar.
  - A **filter box per column**: `abc` contains · `=abc` equals · `>10` / `<10` compare (numbers numerically, text naturally) · `=` is empty (missing, null, "", [] or {}) · `!=` not empty. The syntax is in each box's tooltip.
  - Click a header to sort (ascending, descending, off). Missing and null sort last.
  - The count shows "665 of 30,000" while filtering.
  - **Export** menu (acts on the filtered, sorted rows; `#` isn't exported):
    - **Save as CSV…**: native save dialog (a small Rust command, `save_text_file`, using `tauri-plugin-dialog`; only the chosen path is written). UTF-8 with a BOM so Excel reads accents. In a browser it's a download.
    - **Copy as CSV** (RFC 4180: commas, CRLF, quotes doubled), **Copy for spreadsheets** (tab-separated, pastes straight into cells), **Copy as JSON** (values exactly as written).
    - Numbers are exported exactly as written; nested values as full compact JSON; null and missing are empty.
    - Text starting with `=`, `+`, `-` or `@` gets a leading `'` (the usual guard against spreadsheet formula injection; spreadsheets hide it).
  - Rows are virtualized (32 px rows), so 30,000 rows stay smooth (each search/filter/sort step ≈ 50–70 ms).
- Status bar: valid/invalid, size (bytes), and top-level type and count ("Object · 12 keys").

## Options

- **Indent:** 2 spaces · 4 spaces · Tab · Minified (persisted; default 2 spaces).
- **Sort keys** (persisted; default off): recursive, by code point.
- **Output view** (persisted).
- Input text is persisted unless it's over 1 MB (it isn't worth a slow relaunch).

## Exactness (the backend detail that matters)

- **Numbers are kept as written.** `JSON.parse` turns `12345678901234567890` into `12345678901234567000`, which silently corrupts IDs. We use our own tokenizer/parser that keeps each number's raw text, so formatting, sorting and minifying never change a value.
- Duplicate keys are kept as-is in Formatted output (and flagged as a warning: "Key "id" appears twice in $.user; most parsers keep the last one").
- Strings keep their original escapes.

## Views / layout

- Header action: **Sort keys** toggle (affects every view). **Indent** (2 · 4 · Tab · Minify) sits in the Output pane header and shows only in the Formatted view; tabs are drawn as faint arrows so Tab and 4 spaces look different. No primary button: output updates live (debounced ~150 ms). Input pane: Clear and **Hide input** (the output then takes the full width; **Show input** sits next to the Output title; persisted, and never hidden while the input is empty). Tree: Expand all / Collapse all.
- `SplitPane`: **Input** on the left; **Output** on the right with the view switch in its pane header plus a copy button. Stacks under 960 px.
- Errors: an inline banner under the input ("Expected , or }. Is a comma missing? (line 4, column 17)"); the error line is tinted and the character underlined (`errorMarker` in `src/ui`). The output keeps the last valid result, dimmed, labelled "Last valid JSON".
- Dropping files needs `dragDropEnabled: false` on the Tauri window (otherwise Tauri swallows HTML5 drops).
- Find targets (⌘F): input editor, formatted output, tree, table.

## Edge cases and invalid input

| Input | Expected |
|---|---|
| Empty | Empty state: "Paste JSON on the left or drop a .json file." with Load sample |
| `{"a": 1,}` | "Trailing comma. JSON doesn't allow a comma before }." (line 1, column 8: the comma itself) |
| `{a: 1}` | "Property names need double quotes, like "a"." (line 1, column 2) |
| `{'a': 1}` | "Strings need double quotes, not single quotes." (line 1, column 2) |
| `// comment` | "JSON doesn't allow comments." (line 1, column 1) |
| `{"a": 1` | "Unexpected end of input. Missing }." (line 1, column 8) |
| `NaN`, `Infinity`, `undefined` | "… isn't valid JSON. Use null or a string." |
| `12345678901234567890` | Kept exactly |
| `"é"` | Kept as written in Formatted; shown as é in Tree |
| Duplicate keys | Kept, with a warning |
| 5 MB | UI stays responsive: inputs over 256 KB are parsed in a Web Worker; syntax colouring is off over 1 MB; the Tree is virtualized and shows 200 children per container, then "Show more" |
| Deep nesting (10,000 levels) | No stack overflow (iterative parser); Tree shows it |

## Keyboard

- Everything reachable with Tab. Tree: ↑/↓ move, ←/→ collapse/expand, Enter copies the path.
- No Ctrl+letter shortcuts.

## Smart paste detection (v0.2+)

- Starts with `{` or `[` and parses → 0.9.

## Privacy

- No secrets by design, but pasted JSON can contain them; inputs over 1 MB aren't persisted, and Settings → Clear saved data removes the rest.

## Dependencies

- `@codemirror/lang-json` (highlighting only; small, part of the CodeMirror family we already ship). Parser, formatter, tree and table virtualization are our own code.

## Acceptance criteria

**PR A**
- [x] Format (2 / 4 / tab), minify, sort keys, numbers kept exactly
- [x] Validate with line + column and the error position highlighted
- [x] Tree with click-to-copy paths
- [x] 5 MB input without freezing (Web Worker)

**PR B**
- [x] Table view with search, per-column filters, sort, count, virtualization, copy rows
- [x] Meets the definition of done in `CLAUDE.md`

## Out of scope (v0.1)

- JSON5 / JSONC input (comments, trailing commas). Possible "Allow comments" toggle later.
- JSONPath / jq queries (backlog), JSON ↔ YAML/TOML, type generation (v0.3).
- Editing values in the tree.
