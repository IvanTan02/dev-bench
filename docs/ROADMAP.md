# DevBench roadmap

> Fast, private, offline developer utilities in one keyboard-driven Mac app — built so adding a tool is cheap.

**Current phase:** Phase 1 — v0.1 tools
**Next release:** v0.1 (Phases 0–3)

---

## Decisions log

| Date | Decision | Why |
|---|---|---|
| 2026-12-03 | Tauri 2 + React + TypeScript (over SwiftUI) | Web/TS background; keeps Windows/Linux open later; folder-per-tool plugin model fits well; ~10 MB app vs ~150 MB Electron |
| 2026-12-03 | Standard window + global hotkey (not a menu-bar popover) | JSON, JWT and Regex tools need room |
| 2026-12-03 | Open source; notarized DMG on GitHub Releases + Homebrew cask | Distribution plan |
| 2026-12-03 | Name: **DevBench** | Avoids collision with DevToys / DevUtils |
| 2026-12-03 | Fresh project (not evolving `dev-workbench`, the earlier Vue prototype) | Clean start on the agreed stack and architecture |
| 2026-12-03 | CSV deferred to v0.2 | A good table UI is a project of its own; JSON table view comes first |
| 2026-12-03 | Find is ⌘F (not Ctrl+F) | Mac convention; Ctrl+F moves the cursor in macOS text fields |
| 2026-12-03 | Accent color teal `#14b8a6` | Chosen from mockup review |
| 2026-12-03 | SQL tool (explain query, explain plan, query builder) added to v0.1; URL tools moved to v0.2 | User priority |
| 2026-12-03 | SQL tool taken back out of v0.1 | Prototype output wasn't good enough; needs a design rethink before it's scheduled. Draft kept in `design/archive/sql-tool-draft.js` |
| 2026-12-03 | Text diff and Cron explainer pulled into v0.1 from v0.2; Cron gets a builder view | User priority |
| 2026-12-03 | Find lives on ⌘F only (no toolbar search button) | Keeps the toolbar clean |
| 2026-12-04 | CSP `connect-src` = Tauri IPC only (`ipc: http://ipc.localhost`), not `'none'` | Tauri 2's `invoke()` needs it; still no network host |
| 2026-12-04 | Lucide icons and bundled Inter / Geist fonts (supersedes Tabler + SF Pro) | Matches `design-system/MASTER.md` |
| 2026-12-04 | TypeScript pinned to ~6.0 | `typescript-eslint` doesn't support TS 7 yet |
| 2026-12-04 | JSON tool uses its own parser, not `JSON.parse` | Keeps 64-bit numbers and escapes exact; positioned errors on WebKit; no stack overflow on deep nesting |
| 2026-12-04 | JSON shipped in two PRs: core, then table view | Table view is as large as the rest of the tool |
| 2026-12-04 | `tauri-plugin-dialog` + one Rust command (`save_text_file`) for saving files | WKWebView can't save downloads; no fs plugin needed, and only the path the user picks is written |
| 2026-12-04 | JWT part colours blue / violet / teal (`--jwt-*`), from the prototype | `MASTER.md` had no JWT colours; the prototype's match the syntax palette, so contrast is already checked |

---

## Phase 0 — Scaffold

- [x] Tauri 2 + Vite + React + TypeScript (`strict`) project
- [x] Tailwind wired to CSS-variable design tokens (light + dark)
- [x] Vitest, ESLint, Prettier, `typecheck` script
- [x] `src/tools/registry.ts` with `import.meta.glob` auto-discovery + `ToolManifest` / `Result<T>` types
- [x] App shell: titlebar, sidebar (categories, filter, pinned), routing `/tool/:id`
- [x] ⌘K command palette (`cmdk`)
- [x] App-wide find bar (⌘F) + `useFindTargets` hook
- [x] Shared `src/ui`: Editor (CodeMirror 6), CopyButton, SplitPane, Field, ErrorBanner, DataTable
- [x] `usePersistentState` (versioned localStorage keys)
- [x] `src/lib/native.ts` wrappers with browser fallbacks
- [x] Strict CSP (`connect-src` limited to Tauri IPC) and minimal Tauri capabilities
- [x] `src/tools/_template` + `npm run new-tool <id>`
- [x] GitHub Actions CI: lint, typecheck, test on every PR

## Phase 1 — v0.1 tools

### Time converter (`timestamp`)
- [x] Paste any Unix timestamp; auto-detect seconds / ms / µs / ns
- [x] Output ISO 8601, RFC 2822, local, UTC, relative ("3 days ago")
- [x] Time zone picker for the local output
- [x] Reverse: date picker / typed date → Unix seconds and ms
- [x] "Now" button

### JSON (`json`)
- [x] Format (2 / 4 spaces / tabs), minify
- [x] Validate with line + column and highlighted error position
- [x] Sort keys
- [x] Collapsible tree; click a node to copy its path (`$.users[3].email`)
- [x] **Table view** for arrays (root or node selected in tree):
  - [x] Columns = union of object keys; nested values shown compactly, click to open in tree
  - [x] Global search with highlighted matches
  - [x] Per-column filters: contains / equals / > / < / is empty
  - [x] Click header to sort
  - [x] "Showing N of M rows" count
  - [x] Row virtualization (10k+ rows stay smooth)
  - [x] Copy filtered rows as JSON
  - [x] Export filtered rows: save as CSV, copy as CSV / tab-separated / JSON
- [x] Hide the input to give the output the full width
- [x] 5 MB input without freezing the UI

### JWT inspector (`jwt`)
- [x] Decode header and payload, color-coded token parts
- [x] `exp` / `iat` / `nbf` as readable dates; flag expired / not-yet-valid
- [x] Verify locally: HS256/384/512 (secret); RS/ES/PS (PEM or JWK public key) via WebCrypto
- [x] "Never leaves this Mac" notice; secrets never persisted

### Base64 (`base64`)
- [ ] Text encode / decode, UTF-8 safe, standard + URL-safe
- [ ] Image → data URI (drag and drop); data URI → image preview

### UUID / ULID (`uuid`)
- [ ] Generate UUID v4, v7, ULID
- [ ] Bulk 1–1000; upper/lower case; with/without hyphens
- [ ] Decoder: v7 / ULID → timestamp and version

### Regex tester (`regex`)
- [ ] Live match highlighting
- [ ] Flags g, i, m, s, u, y as toggles
- [ ] Match + capture group table, including named groups
- [ ] Replace mode with live preview (`$1`, `$<name>`)
- [ ] Cheat sheet panel

### Text diff (`diff`)
- [ ] Two inputs (original / changed); paste, drop a file, or swap sides
- [ ] Side-by-side and inline views; line-level diff with word-level highlights inside changed lines
- [ ] Options: ignore whitespace, ignore case
- [ ] Next / previous change (⌥↓ / ⌥↑); "N additions, M removals" count
- [ ] Copy as unified diff (`.patch`)
- [ ] 5 MB inputs without freezing (diff runs in a Web Worker)
- Dependency: a diff library (e.g. `diff`, ~30 KB) or our own Myers implementation. Decide at build time with a bundle-size check

### Cron (`cron`)
Two views in a segmented switch: **Explain · Build**. Both share the expression, so switching views keeps your work.

**Explain**
- [ ] Paste an expression → plain English ("At 09:30, Monday through Friday")
- [ ] Per-field breakdown (minute, hour, day of month, month, day of week) with what each value means
- [ ] Next 10 run times in local time and UTC (time zone picker)
- [ ] Standard 5-field cron, plus 6-field (seconds) and macros (`@daily`, `@hourly`, …); Quartz `?` / `L` / `W` / `#` noted as a stretch
- [ ] Errors point at the bad field ("Field 2 (hour): 25 is out of range 0–23")

**Build**
- [ ] Pick a schedule: every N minutes · every N hours · daily at a time · on chosen weekdays at a time · monthly on a day at a time
- [ ] Expression, plain English and next runs update live as you pick
- [ ] Advanced mode: edit each of the five fields directly (any, specific values, range, step) for schedules the simple picker can't express
- [ ] Opening Build with an existing expression fills the picker when it matches a simple schedule, otherwise opens Advanced
- [ ] Copy expression button (primary action in this view)

## Phase 2 — Mac feel

- [ ] Global show/hide hotkey (default ⌥Space, configurable)
- [ ] Native menu bar (App, Edit incl. Find, View, Window, Help) + standard shortcuts
- [ ] Window vibrancy / translucency
- [ ] Remember window size and position
- [ ] Pinned tools with ⌘1–9
- [ ] ⌘⇧C copies the current tool's main output
- [ ] Settings window (⌘,): hotkey, theme override, clear saved data

## Phase 3 — Release v0.1

- [ ] App icon
- [ ] Apple Developer ID signing + notarization (needs $99/yr account; until then, unsigned with right-click → Open note)
- [ ] GitHub Actions release workflow on version tag → DMG in GitHub Releases
- [ ] Tauri auto-updater (GitHub Releases feed)
- [ ] Homebrew cask (`brew install --cask devbench`)
- [ ] README screenshots (light + dark)

---

## Backlog

### v0.2
- URL tools: encode/decode (whole URL or component), parse into parts, editable query-param table
- CSV: table view, CSV ↔ JSON, → SQL `INSERT` / Markdown table, column stats
- Hash / HMAC (MD5, SHA-1/256/512) + file checksum verify
- Case converter
- **Smart paste**: hotkey detects clipboard content (JWT, timestamp, JSON, URL, cron) and opens the right tool

### Needs a design rethink
- SQL: explain a query in plain English, explain EXPLAIN plans, build queries from a pasted schema. The first prototype didn't satisfy; revisit the output before scheduling. If it returns, the schema box should flag reserved-word columns and foreign keys that point at missing columns.

### v0.3
- JSON → TypeScript / Zod / Go / Swift types
- JSON ↔ YAML / TOML / XML
- cURL → fetch / axios / Python / Go
- Color converter (HEX/RGB/HSL/OKLCH) + contrast checker
- Number base converter
- CIDR / subnet calculator
- chmod calculator

### Later
- Markdown preview, XML/HTML formatter
- Fake data generator
- JSONPath / jq-style query
- "Send to tool" chaining
- Per-tool history
- Windows / Linux builds

## Out of scope (for now)

Cloud sync or accounts · third-party plugins loaded at runtime · AI features · anything requiring network access.
