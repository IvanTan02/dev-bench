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

Before saying a change is done: `npm run lint && npm run typecheck && npm test` must pass.

## Stack

Tauri 2 (Rust shell) · React · Vite · TypeScript (`strict`) · Tailwind · Vitest · CodeMirror 6 (all code/text editors) · `cmdk` (⌘K palette) · Tabler icons (outline).

## Layout

```
src/app/       shell: window layout, sidebar, ⌘K palette, find bar, routing, settings
src/ui/        shared components (Editor, CopyButton, SplitPane, Field, ErrorBanner, DataTable, FindBar)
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
  icon: string;          // Tabler outline icon name, e.g. 'braces'
  component: React.LazyExoticComponent<React.ComponentType>;
}
```

No central list to edit — adding the folder registers the tool.

## Hard rules

1. **Offline and private.** No runtime network requests, no telemetry, no CDN fonts/scripts. Everything is bundled. The CSP enforces `connect-src 'none'`; never loosen it.
2. **`logic.ts` is pure.** No React, DOM or Tauri imports. Deterministic: pass time (`now`) and randomness (`rng`) in as arguments.
3. **Tools never import other tools.** Shared code goes in `src/ui` or `src/lib`.
4. **Native/Tauri APIs only via `src/lib`** typed wrappers, each with a browser fallback so `npm run dev` works. Add Rust only when the web platform can't do it.
5. **Platform APIs before dependencies** (`crypto.subtle`, `crypto.randomUUID`, `Intl`, `URL`, `TextEncoder`, `atob`/`btoa`). A new npm dependency needs a stated reason and a bundle-size check.
6. **Bad input never crashes a tool.** Logic returns `Result<T> = { ok: true; value: T } | { ok: false; error: string }` with a human message (include line/column where relevant). UI shows errors inline.
7. **Secrets are never persisted** (JWT secrets/keys, passwords).

## Conventions

- Components PascalCase, named exports. Files for hooks: `useThing.ts`.
- Per-tool state via `usePersistentState(toolId, key, default)` (localStorage, versioned key).
- Every output has a copy button. Debounce expensive work (~150 ms). 5 MB pastes must not freeze the UI — move heavy work to a Web Worker.
- Each tool registers its searchable panes with `useFindTargets(...)` so app-wide ⌘F works.
- Tests sit next to the code. Test logic, not React internals. Cover happy path, edge cases, invalid input.
- Commits: Conventional Commits (`feat(jwt): verify RS256`). Branches: `feat/<tool-id>`, `fix/<topic>`, `chore/<topic>`.

## Design system (approved mockup)

- Layout: 38 px titlebar (with Offline indicator) · 150 px translucent sidebar (filter box with ⌘K hint, Pinned group with ⌘1–9, then category groups) · per-tool toolbar (segmented view switch left, actions right, **one** primary button max) · find bar under toolbar · content.
- Type: system font (SF Pro) 12 px UI; SF Mono 11.5 px code.
- **Accent: teal `#14b8a6`**; selection = accent at 15% alpha. Find highlights = yellow ~40% alpha.
- Light/dark follows the system. All colors are CSS variables on `:root` consumed by Tailwind — **never hardcode hex in components**. Full token table in `docs/ARCHITECTURE.md`.
- Copy: sentence case, verb-first buttons ("Format", "Copy rows"), no "please"/"successfully", errors say what happened + what to do.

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
