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
  icon: string;                      // Tabler outline icon name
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

- CSP in `tauri.conf.json`: `default-src 'self'; connect-src 'none'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'`. No remote fonts or scripts.
- Tauri capabilities: only the plugins actually used (clipboard, global-shortcut, window-state, updater). The updater is the only network access and happens in Rust, outside the WebView.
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

Defined as CSS variables on `:root` (light) and `[data-theme="dark"]` / `prefers-color-scheme: dark`, then mapped in `tailwind.config`. Components use Tailwind classes or `var(--…)` — never raw hex.

| Token | Light | Dark |
|---|---|---|
| `--bg` | `#ffffff` | `#1e1e20` |
| `--sidebar` | `#f1f1f3` | `#28282b` |
| `--panel` | `#f6f6f8` | `#2a2a2d` |
| `--border` | `#e2e2e7` | `#3a3a3e` |
| `--text` | `#1d1d1f` | `#ececf0` |
| `--text-muted` | `#6e6e76` | `#9a9aa2` |
| `--code-bg` | `#fafafb` | `#18181a` |
| `--accent` | `#14b8a6` | `#14b8a6` |
| `--accent-bg` | accent @ 15% | accent @ 15% |
| `--find-highlight` | `rgba(250,204,21,.45)` | `rgba(250,204,21,.35)` |
| `--success` | `#22c55e` | `#22c55e` |
| `--danger` | `#f87171` | `#f87171` |
| `--jwt-header` | `#f472b6` | `#f472b6` |
| `--jwt-payload` | `#a78bfa` | `#a78bfa` |
| `--jwt-signature` | `#2dd4bf` | `#2dd4bf` |

Typography: `-apple-system` (SF Pro) 12 px UI, `ui-monospace` (SF Mono) 11.5 px code. Radii: 6 px controls, 10 px window/popovers. Icons: Tabler outline, 14–16 px.

Layout: 38 px titlebar · 150 px sidebar · per-tool toolbar · find bar · content.

## Future hooks

- **Smart paste (v0.2):** optional `detect(input)` on the manifest; the hotkey reads the clipboard and opens the highest-confidence tool with the input pre-filled.
- **Send to tool (later):** tools declare `inputs` / `outputs` content types (`json`, `text`, `timestamp`, …) so output can be handed to a compatible tool.
- **Cross-platform (later):** nothing in `src/` should be macOS-specific; platform differences go in `src/lib/native.ts` and `src-tauri/`.
