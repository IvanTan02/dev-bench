# Contributing to DevBench

Thanks for helping! DevBench is built so that adding a tool is a small, self-contained change.

## Setup

1. Install Node.js LTS, Rust ([rustup](https://rustup.rs)) and Xcode Command Line Tools.
2. `npm install`
3. `npm run tauri dev` (desktop) or `npm run dev` (browser, faster for UI work).

## Adding a tool

1. **Spec it.** Copy [`docs/tools/_TEMPLATE.md`](docs/tools/_TEMPLATE.md) to `docs/tools/<id>.md` and fill it in. For new tool ideas, open an issue with the spec first.
2. **Scaffold it.** `npm run new-tool <id>` creates `src/tools/<id>/` — it's registered automatically.
3. **Logic first.** Write `logic.ts` (pure functions) and `logic.test.ts`. Cover the happy path, edge cases and invalid input.
4. **Then the UI.** Build `Tool.tsx` using components from `src/ui`.
5. **Check the definition of done** (below) and tick the item in [`docs/ROADMAP.md`](docs/ROADMAP.md).

## Rules

- **Offline only** — no network requests, telemetry, or CDN assets.
- **`logic.ts` is pure** — no React, DOM or Tauri; pass time/randomness in.
- **Tools don't import other tools** — share via `src/ui` / `src/lib`.
- **Native APIs only through `src/lib`**.
- **Prefer platform APIs** over new dependencies; justify any new package and its size.
- **Never persist secrets.**

Full details: [`CLAUDE.md`](CLAUDE.md) and [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

## Definition of done

- [ ] Logic tests: happy path, edge cases, invalid input
- [ ] Fully keyboard-usable; findable via ⌘K
- [ ] State persists across relaunch (except secrets)
- [ ] Works with networking off
- [ ] Supports app-wide ⌘F
- [ ] Looks right in light and dark mode

## Pull requests

- Title uses [Conventional Commits](https://www.conventionalcommits.org): `feat(regex): named group table`
- `npm run lint && npm run typecheck && npm test` pass
- UI changes include light and dark screenshots
- ROADMAP updated if it changes scope or status
