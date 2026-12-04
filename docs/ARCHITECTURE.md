# DevBench architecture

The "why" and the details behind the rules in `CLAUDE.md`.

## Overview

```
┌──────────────────────────── DevBench.app ─────────────────────────────┐
│                                                                       │
│  Tauri shell (Rust, src-tauri/)                                       │
│  ├─ window (vibrancy, size/position)   ├─ global hotkey               │
│  ├─ native menu bar                    └─ updater                     │
│                 ▲  typed IPC (invoke / events)                        │
│                 │                                                     │
│  WebView (WKWebView) — React app                                      │
│  ┌─────────────────────────────────────────────────────────────────┐  │
│  │ src/app  shell: sidebar · ⌘K palette · find bar · routes · settings│
│  │    │                                                            │  │
│  │    ▼                                                            │  │
│  │ src/tools/registry.ts  ── auto-discovers ──►  src/tools/<id>/    │  │
│  │                                              index.ts (manifest) │  │
│  │                                              Tool.tsx  (UI)      │  │
│  │                                              logic.ts  (pure)    │  │
│  │    │                                                            │  │
│  │    ▼                                                            │  │
│  │ src/ui (shared components)      src/lib (helpers + native.ts)   │  │
│  └─────────────────────────────────────────────────────────────────┘  │
└───────────────────────────────────────────────────────────────────────┘
```

Dependencies only point downward: `app → tools → ui/lib`. Tools never import each other; `ui` and `lib` never import tools.

## Tool discovery

```ts
// src/tools/registry.ts
const modules = import.meta.glob<{ default: ToolManifest }>('./*/index.ts', { eager: true });
export const tools: ToolManifest[] = Object.values(modules)
  .map((m) => m.default)
  .sort((a, b) => a.name.localeCompare(b.name));
export const toolById = new Map(tools.map((t) => [t.id, t]));
```

- Manifests load eagerly (tiny); each `Tool.tsx` loads lazily via `React.lazy`, so startup cost doesn't grow with the number of tools.
- The sidebar, ⌘K palette and routes (`/tool/:id`) are all derived from `tools`.
- Folders starting with `_` (e.g. `_template`) are ignored by the glob pattern convention — the registry filters out ids starting with `_`.

## Core types

```ts
export type Category = 'time' | 'data' | 'encoding' | 'security' | 'generators' | 'text' | 'web';

export interface ToolManifest {
  id: string;
  name: string;
  description: string;
  category: Category;
  keywords: string[];
  icon: LucideIcon;                  // component from 'lucide-react'
  component: React.LazyExoticComponent<React.ComponentType>;
  // Reserved for v0.2 smart paste:
  // detect?: (input: string) => number; // 0..1 confidence
}

export type Result<T> = { ok: true; value: T } | { ok: false; error: string; line?: number; column?: number };
```

Category display order: Time · Data · Encoding · Security · Generators · Text · Web.

## State and persistence

- `usePersistentState(toolId, key, defaultValue)` stores values in `localStorage` under `devbench:tool:<id>:v1:<key>`.
- Bump the `v1` segment when a tool's stored shape changes; old keys are ignored (and cleaned up by Settings → Clear saved data).
- App-level preferences (pinned tools, theme override, hotkey) live under `devbench:app:v1:*`; window size/position are handled by Tauri.
- **Never persist secrets** (JWT secrets/keys). Mark such fields with plain `useState`.

## Find (⌘F)

- `src/app` owns a single `FindBar`. ⌘F opens it; Enter / ⇧Enter or ⌘G / ⇧⌘G step through matches; Esc closes.
- Tools expose searchable panes with `useFindTargets([...])`. A target is either a CodeMirror view (search via `@codemirror/search` cursor + decorations) or a custom searchable (e.g. `DataTable`) implementing `{ setQuery(q), next(), prev(), count }`.
- If the focused target provides its own search box (JSON table view), ⌘F focuses that instead.

## Native bridge

- `src/lib/native.ts` is the only module that imports `@tauri-apps/*` (clipboard, global shortcut, window, dialog).
- Every function has a browser fallback (e.g. `navigator.clipboard`), detected via `isTauri()`, so `npm run dev` works in a normal browser.
- Rust commands are added only when the web platform can't do it; keep `src-tauri/` thin.

## Security and privacy

- CSP in `tauri.conf.json`: `default-src 'self'; connect-src ipc: http://ipc.localhost; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; font-src 'self'; object-src 'none'`. No remote fonts or scripts.
  - Why `connect-src` isn't `'none'`: Tauri 2 delivers `invoke()` calls (clipboard, window dragging) over its custom `ipc:` protocol, with `http://ipc.localhost` as the fallback. Both stay inside the app; no network host is ever allowed.
  - `devCsp` additionally allows `ws://localhost:1420` for Vite hot reload during `tauri dev` only.
- Tauri capabilities (`src-tauri/capabilities/default.json`): only what's used — today `core:default`, `core:window:allow-start-dragging`, clipboard read/write text. Global shortcut, window state and updater are added in Phase 2–3. The updater is the only network access and happens in Rust, outside the WebView.
- Crypto (JWT verify, hashes, UUIDs) uses WebCrypto.

## Performance targets

| Metric | Target |
|---|---|
| Cold start to interactive | < 300 ms |
| Tool switch | < 50 ms |
| Format 5 MB JSON | UI stays responsive (Web Worker if > ~1 MB) |
| JSON table, 10k rows | smooth scroll (row virtualization) |
| App download size | < 15 MB |

## Design tokens

The full system (tokens, type scale, components, contrast checks) is in **`design-system/MASTER.md`**. Implementation: CSS variables on `:root` (light), `prefers-color-scheme: dark` and `[data-theme="dark"]` in `src/styles.css`, mapped to Tailwind with `@theme inline` (`bg-surface`, `text-muted`, `border-border-input`, `text-accent-text`, `rounded-control`, `shadow-popover`, …). Components never use raw hex.

Fonts are bundled from `@fontsource-variable/{inter,geist,geist-mono}`; icons are `lucide-react` components (1.5 px stroke, 16 px).

Layout: 44 px titlebar · 240 px sidebar · tool header · one workspace surface (`.split` stacks under 960 px via a container query) · status bar.

## Future hooks

- **Smart paste (v0.2):** optional `detect(input)` on the manifest; the hotkey reads the clipboard and opens the highest-confidence tool with the input pre-filled.
- **Send to tool (later):** tools declare `inputs` / `outputs` content types (`json`, `text`, `timestamp`, …) so output can be handed to a compatible tool.
- **Cross-platform (later):** nothing in `src/` should be macOS-specific; platform differences go in `src/lib/native.ts` and `src-tauri/`.
