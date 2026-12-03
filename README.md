# DevBench

**Fast, private, offline developer utilities for macOS — in one keyboard-driven app.**

<!-- badges: CI · license — add once the GitHub repo exists -->

<!-- screenshot: light + dark, add in Phase 3 -->

> 🚧 Early development — see the [roadmap](docs/ROADMAP.md).

## Why

- **Offline and private.** Nothing you paste ever leaves your Mac. The app has no network access at all (except checking for updates).
- **Fast.** Native shell, ~10 MB download, instant tool switching.
- **Keyboard-first.** ⌥Space to summon, ⌘K to jump to any tool, ⌘F to find in any tool.

## Tools (v0.1)

| Tool | What it does |
|---|---|
| Time converter | Unix timestamps (s/ms/µs/ns) ↔ ISO, RFC 2822, local, UTC, relative |
| JSON | Format, minify, validate, sort keys, tree view, table view with search and filters |
| JWT inspector | Decode, readable claims, verify HS/RS/ES/PS signatures locally |
| Base64 | Text (UTF-8, URL-safe) and image ↔ data URI |
| UUID / ULID | Generate v4, v7, ULID in bulk; decode timestamps |
| Regex tester | Live highlighting, groups, flags, replace preview |
| Text diff | Side-by-side or inline, word-level highlights, copy as patch |
| Cron | Explain an expression in plain English, or build one from a schedule picker; next run times |

Coming next: URL tools, CSV, hashing, smart paste and more — see the [roadmap](docs/ROADMAP.md).

## Install

Not released yet. Once it is:

- Download the `.dmg` from [Releases](../../releases), or
- `brew install --cask devbench`

If a build isn't notarized yet, right-click the app → **Open** the first time.

## Development

Prerequisites: Node.js LTS, Rust (via [rustup](https://rustup.rs)), Xcode Command Line Tools (`xcode-select --install`).

```bash
npm install
npm run tauri dev    # desktop app
npm run dev          # UI only, in the browser
npm test
```

Adding a tool takes one folder — see [CONTRIBUTING.md](CONTRIBUTING.md). How it fits together: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## License

[MIT](LICENSE)
