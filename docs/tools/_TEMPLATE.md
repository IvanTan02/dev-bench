# Tool spec: <Tool name>

- **id:** `<kebab-case-id>`
- **Category:** time | data | encoding | security | generators | text | web
- **Icon:** `<LucideIconComponent>` (from `lucide-react`, e.g. `Clock`)
- **Keywords (⌘K):** <comma-separated extra search terms>
- **Target release:** v0.x

## Purpose and users

What problem does it solve, and when does a developer reach for it? One or two sentences.

## Inputs

- What the user pastes / types / drops.
- What gets auto-detected (format, units, encoding…).

## Outputs

- Each output pane/field, and what's copyable.

## Options

- Toggles, selects and their defaults (and which are persisted).

## Views / layout

- Toolbar: segmented view switch (if any), actions, the single primary button.
- Panes, and which are find targets (⌘F).

## Edge cases and invalid input

| Input | Expected behaviour / error message |
|---|---|
| Empty | Neutral empty state, no error |
| <malformed example> | "<What happened. What to do.>" |
| Very large (5 MB) | Stays responsive |

## Keyboard

- Tool-specific shortcuts (avoid Ctrl+letter; don't clash with app shortcuts ⌘K ⌘F ⌘G ⌘⇧C ⌘1–9 ⌘,).

## Smart paste detection (v0.2+)

- Rule for `detect(input)` and its confidence, e.g. "three base64url segments separated by dots → 0.95".

## Privacy

- Any secrets involved? They must not be persisted.

## Acceptance criteria

- [ ] …
- [ ] …
- [ ] Meets the definition of done in `CLAUDE.md`

## Out of scope

- …
