# Tool spec: Timestamp

- **id:** `timestamp`
- **Category:** time
- **Icon:** `Clock` (from `lucide-react`)
- **Keywords (⌘K):** unix, epoch, date, time, convert, iso 8601, rfc 2822, time zone, milliseconds
- **Target release:** v0.1

## Purpose and users

Turn a Unix timestamp from a log, database row or API response into a readable date, or turn a date into a timestamp. Two editable fields show the same instant; editing either updates everything.

## Inputs

- **Date and time** (first field). Shows `YYYY-MM-DD HH:mm:ss[.SSS]` in the selected zone. Accepts:
  - **ISO 8601**: `2026-12-03`, `2026-12-03T10:00`, `2026-12-03 10:00:00.123`, with an optional `Z` or `±HH:MM` / `±HHMM` / `±HH`. A date with no zone is read in the **selected time zone**.
  - **RFC 2822**: `Thu, 03 Dec 2026 10:00:00 +0000`, with an optional weekday and seconds. Zones: `±HHMM`, `UT`/`UTC`/`GMT`/`Z`, and `EST` / `EDT` / `CST` / `CDT` / `MST` / `MDT` / `PST` / `PDT`.
  - A calendar button inside the field opens the **date picker** (`DateTimePicker` in `src/ui`): a month calendar plus hour / minute / second fields. Arrow keys move the day, PageUp/PageDown the month, Enter picks, Esc closes. It works in the selected zone.
- **Unix timestamp** (second field), with a **Seconds | Milliseconds** switch inside it. Spaces, `_` and `,` are ignored; a sign and a fraction are allowed.
  - 8 digits or fewer are read in the switch's unit.
  - Longer values pick the unit by digit count and move the switch: ≤ 11 seconds, 12–14 milliseconds. 15–17 (µs) and ≥ 18 (ns) are read exactly; the hint says so, and the field shows the switch's unit once you leave it.
- Dates are parsed by our own code, never `Date.parse`, so the app (WebKit) and the tests (V8) agree.

## Outputs

- **Readout:** the weekday and zone abbreviation, a large time, the date, and a relative badge ("3 days ago"). The copy button copies the full local date and time.
- **Formats:** ISO 8601 (UTC), ISO 8601 with the zone's offset, and RFC 2822 (UTC).
- **Unix time:** seconds, milliseconds, microseconds and nanoseconds, computed exactly with `BigInt`.
- Every value has a copy button.

## Options

- **Time zone** (persisted), a secondary control in the readout. A searchable list (`SearchSelect` in `src/ui`) of every zone `Intl` knows, with the system zone and UTC first. Search by city, region, IANA id, abbreviation or offset (`tokyo`, `EST`, `gmt+8`, `+05:30`). If a saved zone is no longer valid, the system zone is used.
- **Unit** (persisted): seconds or milliseconds.
- **Instant** (persisted, exact nanoseconds).

## Views / layout

- Header action: **Now** (the primary button). In seconds mode it drops the milliseconds.
- One workspace surface, split into sections by hairlines. No card around each value.
  1. **Inputs:** Date and time, then Unix timestamp. Side by side when the tool area is ≥ 768 px wide; stacked when narrower.
  2. **Readout**, with the time zone picker and copy button on the right.
  3. **Formats** grid.
  4. **Unix time** grid.
- Both grids are ⌘F targets (`ValueGrid` in `src/ui`).
- Status bar: the timestamp unit and the zone id.

## Edge cases and invalid input

| Input | Expected |
|---|---|
| Empty field | Nothing changes; the field shows the current value again when you leave it. |
| `hello` in Date and time | "That isn't a date we recognise. Try 2026-12-04 10:33:25, ISO 8601 or RFC 2822." |
| `hello` in Unix timestamp | "Enter digits only, like 1796292000. Type dates in the Date and time field." |
| `2026-02-30` | "February 2026 has 28 days. Check the day." |
| `2026-13-01` | "Month 13 doesn't exist. Use 01–12." |
| `999999999999999999999999999` (27 digits) | "That's beyond the dates a computer can show (about 275,000 years either side of 1970). Check the units." |
| Negative (`-1`) | Valid: 1969-12-31T23:59:59Z |
| 8-digit or shorter value | Read in the unit the switch shows. |
| Local time skipped by DST (New York 2026-03-08 02:30) | Moves forward to 03:30, with the note "02:30 doesn't exist in America/New_York (clocks skip ahead), so this is 03:30." |
| Local time that happens twice (New York 2026-11-01 01:30) | Uses the earlier one, with the note "01:30 happens twice in America/New_York; this is the first (earlier) one." |

## Keyboard

- Everything can be reached with Tab. The zone list: type to filter, ↑/↓, Enter, Esc; focus returns to the zone button. No tool-specific shortcuts.

## Smart paste detection (v0.2+)

- 10 or 13 digits → 0.9. Other digit counts from 9 to 19 → 0.5. An ISO 8601 or RFC 2822 date → 0.8.

## Privacy

- No secrets are involved.

## Acceptance criteria

- [ ] Detects s / ms / µs / ns, including negatives, with exact µs/ns maths
- [ ] Outputs ISO 8601 (UTC and zoned), RFC 2822, local, relative, and Unix s/ms/µs/ns
- [ ] Time zone picker, persisted
- [ ] Typed ISO / RFC dates and the date picker convert to Unix time; zone-less dates use the selected zone, with DST gaps and overlaps handled and explained
- [ ] Now button
- [ ] Meets the definition of done in `CLAUDE.md`

## Out of scope

- Natural-language dates ("next friday")
- Date arithmetic and durations
- Custom format strings
