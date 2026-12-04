# DevBench design system — MASTER

> Global source of truth for DevBench's look. Page/tool-specific overrides go in `design-system/pages/<tool>.md` and win over this file.
> **Status:** proposed (2026-12-03) — awaiting approval before components are refactored.

## Direction

Modern, high-craft developer tool in the spirit of Linear, Stripe and Vercel: **Minimalism & Swiss style** — neutral zinc canvas, one teal accent, hierarchy from type weight and size (not coloured boxes), hairline dividers instead of nested cards, dense but breathable.

### Provenance

Generated with `ui-ux-pro-max` (`--design-system`, variance 3, motion 2, density 7), then curated against the user's brief and the repo's hard rules.

| Generator output | Decision |
|---|---|
| Style: Minimalism & Swiss | **Kept** |
| Primary teal `#0D9488` | **Kept** as fill/ring; `#0F766E` for light-mode text and buttons (white on `#0D9488` is only 3.7:1) |
| Second accent orange `#EA580C` | **Rejected** — one accent only (60-30-10) |
| Teal-tinted background `#F0FDFA` and borders `#99F6E4` | **Rejected** — neutrals must be neutral (zinc) |
| Inter for headings and body | **Partly kept** — Inter body, Geist headings |
| Fonts via Google Fonts CDN | **Rejected** — hard rule 1 (offline). Fonts are **bundled** in the app (OFL-licensed npm packages) |
| "Product demo" landing pattern, GSAP scroll reveal | **Rejected** — this is a desktop tool, not a landing page |
| Subtle hover 150–250 ms, visible focus, reduced motion | **Kept** |

## Colour tokens (60-30-10)

60% neutral canvas · 30% surfaces, text and dividers · 10% teal accent (selection, primary action, focus, links). Status colours appear only as small badges/text.

| Token | Light | Dark | Use |
|---|---|---|---|
| `--bg` | `#FAFAFA` | `#09090B` | App canvas |
| `--surface` | `#FFFFFF` | `#18181B` | Panels, popovers, inputs |
| `--surface-2` | `#F4F4F5` | `#1F1F23` | Sidebar, table header, segmented track, hover |
| `--border` | `#E4E4E7` | `#27272A` | Hairline dividers (decorative) |
| `--border-input` | `#8E8E96` | `#71717A` | Input / control outlines (≥3:1) |
| `--text` | `#09090B` | `#FAFAFA` | Primary text |
| `--text-muted` | `#71717A` | `#A1A1AA` | Secondary text, labels, hints |
| `--accent` | `#0D9488` | `#2DD4BF` | Focus ring, selected icon, active indicators |
| `--accent-text` | `#0F766E` | `#2DD4BF` | Links, accent text |
| `--accent-solid` | `#0F766E` | `#14B8A6` | Primary button fill |
| `--on-accent` | `#FFFFFF` | `#042F2E` | Text on primary button |
| `--accent-subtle` | `rgba(13,148,136,.10)` | `rgba(45,212,191,.12)` | Selected row / nav item wash |
| `--success` | `#15803D` | `#4ADE80` | Valid, verified |
| `--danger` | `#DC2626` | `#F87171` | Errors, expired |
| `--warning` | `#A16207` | `#FBBF24` | Not yet valid, caution |
| `--find` / `--find-current` | yellow 40% / orange 40% + 1.5px ring | yellow 30% / orange 50% | Find matches only |
| Syntax: key / string / number / boolean | `#0F766E` / `#B45309` / `#1D4ED8` / `#7C3AED` | `#5EEAD4` / `#FBBF24` / `#93C5FD` / `#C4B5FD` | Code views |
| JWT parts: header / payload / signature (`--jwt-*`) | `#1D4ED8` / `#7C3AED` / `#0F766E` | `#93C5FD` / `#C4B5FD` / `#5EEAD4` | Colour-coded token parts (JWT tool), from the prototype |

Never hardcode hex in components — Tailwind reads these variables.

### Contrast (WCAG AA verified)

| Pair | Light | Dark |
|---|---|---|
| Text on canvas | 19.1 | 19.1 |
| Muted text on canvas / surface | 4.6 / 4.8 | 7.8 / 6.9 |
| Accent text on surface | 5.5 | 9.5 |
| Primary button label | 5.5 | 5.8 |
| Success / danger / warning text | 5.0 / 4.8 / 4.9 | 10.2 / 6.4 / 10.6 |
| Input outline (non-text, ≥3:1) | 3.3 | 3.7 |
| Focus ring (non-text, ≥3:1) | 3.6 | 10.7 |

`--border` hairlines are decorative separators (no 3:1 requirement); anything a user must identify as a control uses `--border-input`.

## Typography

Bundled, offline: **Geist** (headings, UI emphasis), **Inter** (body/UI), **Geist Mono** (code, IDs, numbers in data). Fallbacks: `-apple-system, system-ui, sans-serif` / `ui-monospace, SF Mono, Menlo`.

| Role | Font | Size / line-height | Weight | Tracking |
|---|---|---|---|---|
| Tool title | Geist | 20 / 28 | 600 | -0.02em |
| Section heading | Geist | 15 / 22 | 600 | -0.01em |
| Body / controls | Inter | 13.5 / 20 | 400–500 | 0 |
| Label / meta | Inter | 12 / 16 | 500 | 0 |
| Code | Geist Mono | 12.5 / 20 | 400 | 0 |
| Data numbers | Geist Mono, tabular | 12.5 | 400 | 0 |

Minimum 12 px. Hierarchy comes from weight and size; colour is reserved for meaning.

## Spacing, radius, elevation

- **4 px grid.** Desktop tool density: page gutter 24 px, panel padding 20–24 px (`p-5`/`p-6`), grid gap 16–24 px (`gap-4`/`gap-6`), control height 32 px, table row 36 px. (The brief's `py-20` section rhythm applies to marketing pages — e.g. the future README/website — not inside the tool.)
- **Radius:** 8 px controls (`rounded-lg`), 12 px panels and popovers (`rounded-xl`), 6 px badges. Nothing else.
- **Elevation:** two levels only. In-flow = 1 px `--border`, no shadow. Floating (palette, find bar, menus, toasts) = 1 px border + `0 8px 24px rgb(0 0 0 / .08)` (dark: `.4`). No glows, no blur.

## Layout shell

```
┌ titlebar 44px: traffic lights · tool title (Geist 600) · view switch · primary action ┐
├ sidebar 220px (surface-2) ┬ content (bg) ───────────────────────────────────────────┤
│ ⌘K search                 │ Tool header: title + one-line description, divider       │
│ Pinned                    │ Input | Output split (1 surface, vertical divider)       │
│ Categories                │ Section headings + hairline dividers, not nested cards   │
│ Settings · Local only     │ Status bar 28px (muted, mono numbers)                    │
└───────────────────────────┴──────────────────────────────────────────────────────────┘
```

- **One surface per tool workspace**, split by 1 px dividers — not a card per pane.
- Sidebar: no boxes around items; selected = `--accent-subtle` wash + accent icon + 500 weight.
- Mobile (≤ 760 px, check at 375): sidebar collapses to a horizontal tool strip; panes stack; inputs 16 px to avoid iOS zoom.
- Desktop check at 1440: content max-width none (tool fills window), side-by-side panes.

## Components

- **Buttons:** primary (accent-solid, max one per view), secondary (surface + `--border-input`), ghost (text only). 32 px high, `rounded-lg`, Lucide icon 16 px left.
- **Icon buttons:** 32 × 32, ghost, always `aria-label`.
- **Segmented control:** `--surface-2` track, raised `--surface` thumb with 1 px border.
- **Inputs:** 32 px, `--surface`, `--border-input`, focus = 2 px `--accent` ring with 2 px offset.
- **Tables:** no zebra; 1 px row dividers; header `--surface-2`, 12 px/500 muted; numbers right-aligned tabular mono; selected row `--accent-subtle`.
- **Badges:** only for status/enums; 6 px radius, tinted bg + coloured text from the same hue; sentence/title case values in Formatted view.
- **Filter chips:** neutral `--surface-2` with `--border`, readable sentence ("Role is Admin").
- **Toasts / palette / find bar:** floating elevation, 12 px radius.
- **Icons:** Lucide, 1.5 px stroke, 16 px (20 px in empty states). No emoji.
- **Motion:** 150 ms ease-out on hover/press/toggles, 200 ms on popovers; nothing animates on scroll; all off under `prefers-reduced-motion`.

## Anti-patterns (never)

Purple/pink/blue glow gradients · heavy drop shadows · neon · glassmorphism blur · a bordered card around every value · zebra + borders + cards stacked · emoji icons · more than one accent hue · mixed radii · misaligned control heights · colour as the only signal · fonts or icons loaded from a CDN.

## Pre-delivery checklist

- [ ] Every text pair ≥ 4.5:1, controls and focus ≥ 3:1 (both themes)
- [ ] Visible focus on every interactive element; full keyboard path
- [ ] 375 px: no horizontal page scroll, stacked panes, 16 px inputs
- [ ] 1440 px: aligned grid, consistent 32 px control heights
- [ ] One primary button per view; one accent hue on screen
- [ ] `prefers-reduced-motion` respected
- [ ] No CDN assets; fonts bundled
