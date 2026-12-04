# DevBench

Offline-first macOS desktop suite of developer utilities (timestamp, JSON, JWT, Base64, UUID, Regex, text diff, cron, …).
Tauri 2 + React + TypeScript. Open source, distributed via GitHub Releases + Homebrew.

- **Current phase, scope and priorities:** `docs/ROADMAP.md` — read it before starting feature work.
- **Architecture details and design tokens:** `docs/ARCHITECTURE.md`.
- **Tool spec template:** `docs/tools/_TEMPLATE.md` — fill one in before building a new tool.

## Commands

```bash
npm run tauri dev        # run the desktop app
npm run dev              # UI only, in the browser (fast iteration on tool UIs)
npm test                 # Vitest (unit tests)
npm run lint             # ESLint + Prettier check
npm run typecheck        # tsc --noEmit
npm run tauri build      # release .app / .dmg
npm run new-tool <id>    # scaffold src/tools/<id> from src/tools/_template
```

Before saying a change is done: `npm run lint && npm run typecheck && npm test` must pass. For UI changes, also check it running at `http://localhost:1420` (use Claude in Chrome; the built-in browser pane refuses localhost) in light and dark mode, and say what you couldn't check (e.g. native dialogs only exist in the Tauri app).

## Stack

Tauri 2 (Rust shell) · React · Vite · TypeScript (`strict`) · Tailwind · Vitest · CodeMirror 6 (all code/text editors) · `cmdk` (⌘K palette) · Lucide icons (`lucide-react`) · bundled fonts (`@fontsource-variable/*`).

## Layout

```
src/app/       shell: window layout, sidebar, ⌘K palette, find bar, routing, settings
src/ui/        shared components (Editor, CopyButton, SplitPane, Field, ErrorBanner, DataTable, ValueGrid,
               SearchSelect, DateTimePicker, Menu, Segmented, syntaxColors, errorMarker, find helpers)
src/lib/       shared helpers + typed native wrappers — the ONLY place that imports @tauri-apps/*
src/tools/     one folder per tool + registry.ts (auto-discovery via import.meta.glob)
src-tauri/     Rust: window, global hotkey, menu, updater — keep it small
docs/          ROADMAP, ARCHITECTURE, tool specs
```

## Tool contract

Every tool lives in `src/tools/<id>/`:

```
index.ts        manifest (ToolManifest) — the only file the registry reads
Tool.tsx        UI only; calls logic.ts
logic.ts        pure functions (all the real work)
logic.test.ts   unit tests for logic.ts
```

```ts
export interface ToolManifest {
  id: string;            // kebab-case, equals folder name
  name: string;          // sentence case, shown in sidebar + palette
  description: string;
  category: Category;    // 'time' | 'data' | 'encoding' | 'security' | 'generators' | 'text' | 'web'
  keywords: string[];    // extra ⌘K search terms
  icon: LucideIcon;      // e.g. Braces from 'lucide-react'
  component: React.LazyExoticComponent<React.ComponentType>;
}
```

No central list to edit — adding the folder registers the tool.

## Hard rules

1. **Offline and private.** No runtime network requests, no telemetry, no CDN fonts/scripts. Everything is bundled. The CSP's `connect-src` allows only Tauri's own IPC channel (`ipc: http://ipc.localhost`) — never a network host; never loosen it.
2. **`logic.ts` is pure.** No React, DOM or Tauri imports. Deterministic: pass time (`now`) and randomness (`rng`) in as arguments.
3. **Tools never import other tools.** Shared code goes in `src/ui` or `src/lib`.
4. **Native/Tauri APIs only via `src/lib`** typed wrappers, each with a browser fallback so `npm run dev` works. Add Rust only when the web platform can't do it (e.g. `save_text_file`: WKWebView can't save downloads).
5. **Platform APIs before dependencies** (`crypto.subtle`, `crypto.randomUUID`, `Intl`, `URL`, `TextEncoder`, `atob`/`btoa`). A new npm dependency needs a stated reason and a bundle-size check.
6. **Bad input never crashes a tool.** Logic returns `Result<T> = { ok: true; value: T } | { ok: false; error: string }` with a human message (include line/column where relevant). UI shows errors inline.
7. **Secrets are never persisted** (JWT secrets/keys, passwords).

## Conventions

- Components PascalCase, named exports. Files for hooks: `useThing.ts`.
- Per-tool state via `usePersistentState(toolId, key, default)` (localStorage, versioned key).
- Every output has a copy button. Debounce expensive work (~150 ms). 5 MB pastes must not freeze the UI — move heavy work to a Web Worker.
- Each tool registers its searchable panes with `useFindTargets(...)` so app-wide ⌘F works. A view with its own search box (JSON table) takes ⌘F with `useFindOverride`.
- Keep user data exact: never round-trip values through `JSON.parse` / `Number` for display, copy or export (64-bit IDs, `0.00`, string escapes). The JSON tool's own parser keeps raw text for this.
- Big input: parse > 256 KB in a Web Worker, skip CodeMirror syntax colouring > 1 MB (its parser blocks in ~100 ms slices), virtualize long lists with fixed row heights. Measure with a `PerformanceObserver` on `longtask`, not by feel.
- macOS file names are case-insensitive: never have two files that differ only in case in one folder (`table.ts` vs `Table.tsx` broke the build).
- Tests sit next to the code. Test logic, not React internals. Cover happy path, edge cases, invalid input.
- Commits: Conventional Commits (`feat(jwt): verify RS256`). Branches: `feat/<tool-id>`, `fix/<topic>`, `chore/<topic>`.

## PR workflow

- Claude opens the PR (big tools split: PR A core, PR B extras) and offers Auto-fix.
- Merge only when the user says "merge": first confirm every check is green on the PR's **latest commit** (`gh pr view N --json headRefOid,statusCheckRollup`), then `gh pr merge N --squash --delete-branch`, `git checkout main && git pull`, and branch for the next ROADMAP item. `main` has no required checks, so GitHub auto-merge would not wait for CI.

## Design system

**Source of truth: `design-system/MASTER.md`** (tokens live in `src/styles.css`; prototype in `design/prototype.html`).

- Layout: 44 px titlebar (drag region, ⌘K, settings) · 240 px sidebar (Search, Pinned with ⌘1–9, category groups, Settings, "Local only") · tool header (title, description, actions — **one** primary button max) · one workspace surface (`Workspace` / `SplitPane`, stacks under 960 px) · status bar. Find bar floats top-right.
- Type (bundled): Inter 13.5 px UI, Geist for headings, Geist Mono 12.5 px code. Minimum 12 px.
- Zinc neutrals, **one teal accent** (`--accent` `#0d9488` / dark `#2dd4bf`). Radii 8 px controls, 12 px panels, 6 px badges. Controls 32 px high.
- Light/dark follows the system (overridable in Settings). All colors are CSS variables mapped in `@theme` — use Tailwind names (`bg-surface`, `text-muted`, `text-accent-text`); **never hardcode hex in components**.
- Copy: sentence case, verb-first buttons ("Format", "Copy rows"), no "please"/"successfully", errors say what happened + what to do.
- **Never native-looking controls** (no plain `<select>`, `<input type="date">` or OS menus): use `SearchSelect`, `DateTimePicker`, `Menu`, `Segmented`. The bar is "polished app", not "college project".
- **Put a control next to what it affects**, and only show it where it does something (JSON indent lives in the Formatted view header, not the tool header). Keyboard: every popover supports ↑/↓, Enter, Esc and returns focus to its trigger.
- UI/UX reviews: use the UI/UX Pro Max skill. When its database has no match for the question, say so and apply its general rules (one primary action, hierarchy by size/spacing/contrast, visible labels, errors next to the field).

## App-wide shortcuts

⌘K palette · ⌘F find · ⌘G / ⇧⌘G next/prev match · ⌘⇧C copy main output · ⌘1–9 pinned tools · ⌘, settings · global show/hide hotkey (default ⌥Space).
Don't bind Ctrl+letter shortcuts — macOS text fields use them for cursor movement.

## Adding a tool

1. Copy `docs/tools/_TEMPLATE.md` → `docs/tools/<id>.md` and fill it in.
2. `npm run new-tool <id>`, fill in `index.ts`.
3. Write `logic.ts` + `logic.test.ts` first, then `Tool.tsx`.
4. Check the definition of done, tick it in `docs/ROADMAP.md`.

## Definition of done (per tool)

- [ ] Logic tests: happy path, edge cases, invalid input
- [ ] Fully keyboard-usable; reachable via ⌘K with good keywords
- [ ] State persists across relaunch (except secrets)
- [ ] Works with networking off
- [ ] Registers find targets (⌘F)
- [ ] Looks right in light and dark mode
- [ ] ROADMAP updated
