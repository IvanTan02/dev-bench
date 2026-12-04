import { err, ok, type Result } from '@/lib/result';

/*
 * Pure functions only: no React, DOM or Tauri. Time (`now`), locale and time zone are passed in.
 * Dates are parsed here with our own rules, never Date.parse, so WebKit (the app) and V8 (tests)
 * behave the same.
 */

export type Unit = 'seconds' | 'milliseconds' | 'microseconds' | 'nanoseconds';

/** Largest instant a JS Date can hold, in ms either side of 1970 (about ±275,000 years). */
export const MAX_MS = 8.64e15;

const NS_PER: Record<Unit, bigint> = {
  seconds: 1_000_000_000n,
  milliseconds: 1_000_000n,
  microseconds: 1_000n,
  nanoseconds: 1n,
};

export type Detected =
  | { kind: 'timestamp'; unit: Unit }
  | { kind: 'date'; format: 'ISO 8601' | 'RFC 2822'; zoned: boolean };

export interface Instant {
  /** Exact time since 1970-01-01T00:00:00Z in nanoseconds. */
  ns: bigint;
  /** Same instant in whole milliseconds (floored), for Date / Intl. */
  ms: number;
  detected: Detected;
  /** Set when a zone-less local time hit a daylight-saving gap or overlap. */
  note?: string;
}

const OUT_OF_RANGE =
  'That’s beyond the dates a computer can show (about 275,000 years either side of 1970). Check the units.';
const UNRECOGNISED =
  'That isn’t a timestamp or a date we recognise. Enter digits like 1796292000, or a date like 2026-12-03T10:00:00Z.';

/** Floor division for BigInt (BigInt `/` truncates toward zero, which is wrong for negatives). */
export function floorDiv(a: bigint, b: bigint): bigint {
  const q = a / b;
  const r = a % b;
  return r !== 0n && r < 0n !== b < 0n ? q - 1n : q;
}

function fromNs(ns: bigint, detected: Detected, note?: string): Result<Instant> {
  const ms = floorDiv(ns, 1_000_000n);
  if (ms > BigInt(MAX_MS) || ms < -BigInt(MAX_MS)) return err(OUT_OF_RANGE);
  return ok({ ns, ms: Number(ms), detected, ...(note ? { note } : {}) });
}

/* ----------------------------------------------------------------------------------------------
 * Unix timestamps
 * --------------------------------------------------------------------------------------------*/

/** Unit from the number of integer digits (leading zeros ignored). */
export function unitForDigits(digits: number): Unit {
  if (digits <= 11) return 'seconds';
  if (digits <= 14) return 'milliseconds';
  if (digits <= 17) return 'microseconds';
  return 'nanoseconds';
}

/**
 * Returns null when the input isn't numeric at all (so date parsing can try).
 * The unit comes from the digit count; numbers of 8 digits or fewer are ambiguous
 * (seconds in 1973 or milliseconds in 1970), so `shortUnit` decides those.
 */
export function parseTimestamp(input: string, shortUnit: Unit = 'seconds'): Result<Instant> | null {
  const s = input.trim().replace(/[\s_,]/g, '');
  const m = /^([+-]?)(\d+)(?:\.(\d+))?$/.exec(s);
  if (!m) return null;
  const [, sign = '', intPart = '0', frac = ''] = m;
  const digits = intPart.replace(/^0+(?=\d)/, '').length;
  if (digits > 30) return err(OUT_OF_RANGE);
  const unit = digits <= 8 ? shortUnit : unitForDigits(digits);
  const per = NS_PER[unit];
  // Fraction digits beyond nanosecond precision are dropped.
  const fracDigits = per.toString().length - 1;
  const fracNs = fracDigits ? BigInt(frac.slice(0, fracDigits).padEnd(fracDigits, '0') || '0') : 0n;
  let ns = BigInt(intPart) * per + fracNs;
  if (sign === '-') ns = -ns;
  return fromNs(ns, { kind: 'timestamp', unit });
}

/* ----------------------------------------------------------------------------------------------
 * Calendar helpers
 * --------------------------------------------------------------------------------------------*/

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export interface Fields {
  year: number;
  month: number; // 1–12
  day: number;
  hour: number;
  minute: number;
  second: number;
  ms: number;
}

export function daysInMonth(year: number, month: number): number {
  return new Date(
    utcMs({ year, month: month + 1, day: 0, hour: 0, minute: 0, second: 0, ms: 0 }),
  ).getUTCDate();
}

/** Like Date.UTC, but years 0–99 are not shifted to 1900–1999. */
export function utcMs(f: Fields): number {
  const d = new Date(0);
  d.setUTCFullYear(f.year, f.month - 1, f.day);
  d.setUTCHours(f.hour, f.minute, f.second, f.ms);
  return d.getTime();
}

function checkFields(f: Fields): string | null {
  if (f.month < 1 || f.month > 12) return `Month ${f.month} doesn’t exist. Use 01–12.`;
  const dim = daysInMonth(f.year, f.month);
  if (f.day < 1 || f.day > dim)
    return `${MONTH_NAMES[f.month - 1]} ${f.year} has ${dim} days. Check the day.`;
  if (f.hour > 23) return `Hour ${f.hour} doesn’t exist. Use 00–23.`;
  if (f.minute > 59) return `Minute ${f.minute} doesn’t exist. Use 00–59.`;
  if (f.second > 59) return `Second ${f.second} doesn’t exist. Use 00–59.`;
  return null;
}

/* ----------------------------------------------------------------------------------------------
 * Time zones
 * --------------------------------------------------------------------------------------------*/

const partsFormatters = new Map<string, Intl.DateTimeFormat>();

function partsFormatter(timeZone: string): Intl.DateTimeFormat {
  let f = partsFormatters.get(timeZone);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hourCycle: 'h23',
      era: 'short',
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
      second: 'numeric',
    });
    partsFormatters.set(timeZone, f);
  }
  return f;
}

export function isValidTimeZone(timeZone: string): boolean {
  try {
    partsFormatter(timeZone);
    return true;
  } catch {
    return false;
  }
}

/** Wall-clock fields of an instant in a time zone. */
export function zonedFields(ms: number, timeZone: string): Fields {
  const parts = partsFormatter(timeZone).formatToParts(new Date(ms));
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((p) => p.type === type)?.value ?? 0);
  const bc = parts.find((p) => p.type === 'era')?.value.startsWith('B') ?? false;
  const year = get('year');
  return {
    year: bc ? 1 - year : year,
    month: get('month'),
    day: get('day'),
    hour: get('hour'),
    minute: get('minute'),
    second: get('second'),
    ms: ((ms % 1000) + 1000) % 1000,
  };
}

/** Offset of `timeZone` from UTC at an instant, in ms (e.g. +08:00 → 28 800 000). */
export function offsetAt(ms: number, timeZone: string): number {
  return utcMs(zonedFields(ms, timeZone)) - ms;
}

const pad = (n: number, w = 2) => String(Math.abs(n)).padStart(w, '0');

function hhmm(f: Pick<Fields, 'hour' | 'minute'>) {
  return `${pad(f.hour)}:${pad(f.minute)}`;
}

/**
 * Wall-clock time in a zone → instant. Matches Temporal's "compatible" rule:
 * a time skipped by DST moves forward; a time that happens twice uses the earlier one.
 */
export function zonedToUtc(f: Fields, timeZone: string): { ms: number; note?: string } {
  const wall = utcMs(f);
  const DAY = 86_400_000;
  const before = offsetAt(wall - DAY, timeZone);
  const after = offsetAt(wall + DAY, timeZone);
  const valid = [...new Set([before, after])]
    .map((o) => wall - o)
    .filter((t) => offsetAt(t, timeZone) === wall - t)
    .sort((a, b) => a - b);
  const first = valid[0];
  if (first !== undefined && valid.length === 1) return { ms: first };
  if (first !== undefined) {
    return {
      ms: first,
      note: `${hhmm(f)} happens twice in ${timeZone}; this is the first (earlier) one.`,
    };
  }
  // In a gap: read the time with the offset from before the change, which moves it forward.
  const ms = wall - before;
  const shifted = zonedFields(ms, timeZone);
  return {
    ms,
    note: `${hhmm(f)} doesn’t exist in ${timeZone} (clocks skip ahead), so this is ${hhmm(shifted)}.`,
  };
}

/** Zones for the picker: system zone and UTC first, then everything Intl supports. */
export function timeZoneOptions(supported: readonly string[], system: string): string[] {
  return [...new Set([system, 'UTC', ...supported])];
}

/* ----------------------------------------------------------------------------------------------
 * Dates
 * --------------------------------------------------------------------------------------------*/

const ISO =
  /^([+-]\d{6}|\d{4})-(\d{2})-(\d{2})(?:[T\s](\d{2}):(\d{2})(?::(\d{2})(?:[.,](\d{1,9}))?)?)?\s*(Z|[+-]\d{2}(?::?\d{2})?)?$/i;

const RFC =
  /^(?:(Mon|Tue|Wed|Thu|Fri|Sat|Sun),?\s+)?(\d{1,2})\s+(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s+(\d{4})\s+(\d{2}):(\d{2})(?::(\d{2}))?\s+([+-]\d{4}|UT|UTC|GMT|Z|[ECMP][SD]T)$/i;

const NAMED_ZONES: Record<string, number> = {
  UT: 0,
  UTC: 0,
  GMT: 0,
  Z: 0,
  EST: -5,
  EDT: -4,
  CST: -6,
  CDT: -5,
  MST: -7,
  MDT: -6,
  PST: -8,
  PDT: -7,
};

/** "+08:00", "+0800", "+08", "Z" → offset in minutes. */
function zoneMinutes(zone: string): number | null {
  const upper = zone.toUpperCase();
  if (upper in NAMED_ZONES) return (NAMED_ZONES[upper] ?? 0) * 60;
  const m = /^([+-])(\d{2}):?(\d{2})?$/.exec(zone);
  if (!m) return null;
  const mins = Number(m[2]) * 60 + Number(m[3] ?? 0);
  if (Number(m[2]) > 23 || Number(m[3] ?? 0) > 59) return null;
  return m[1] === '-' ? -mins : mins;
}

function fracToMsNs(frac: string): { ms: number; subMsNs: bigint } {
  const nine = frac.padEnd(9, '0').slice(0, 9);
  return { ms: Number(nine.slice(0, 3)), subMsNs: BigInt(nine.slice(3)) };
}

function buildDate(
  fields: Fields,
  subMsNs: bigint,
  zone: string | undefined,
  timeZone: string,
  format: 'ISO 8601' | 'RFC 2822',
): Result<Instant> {
  const problem = checkFields(fields);
  if (problem) return err(problem);
  const detected: Detected = { kind: 'date', format, zoned: zone !== undefined };
  if (zone !== undefined) {
    const mins = zoneMinutes(zone);
    if (mins === null) return err(`“${zone}” isn’t a time zone offset. Use Z or ±HH:MM.`);
    const ms = utcMs(fields) - mins * 60_000;
    return fromNs(BigInt(ms) * 1_000_000n + subMsNs, detected);
  }
  const { ms, note } = zonedToUtc(fields, timeZone);
  return fromNs(BigInt(ms) * 1_000_000n + subMsNs, detected, note);
}

/** Returns null when the input doesn't look like a supported date format. */
export function parseDate(input: string, timeZone: string): Result<Instant> | null {
  const s = input.trim();
  const iso = ISO.exec(s);
  if (iso) {
    const [, y = '', mo = '', d = '', h = '0', mi = '0', sec = '0', frac = '', zone] = iso;
    const { ms, subMsNs } = fracToMsNs(frac);
    const fields: Fields = {
      year: Number(y),
      month: Number(mo),
      day: Number(d),
      hour: Number(h),
      minute: Number(mi),
      second: Number(sec),
      ms,
    };
    return buildDate(fields, subMsNs, zone, timeZone, 'ISO 8601');
  }
  const rfc = RFC.exec(s);
  if (rfc) {
    const [, , d = '', mon = '', y = '', h = '', mi = '', sec = '0', zone = ''] = rfc;
    const month = MONTHS.findIndex((m) => m.toLowerCase() === mon.toLowerCase()) + 1;
    const fields: Fields = {
      year: Number(y),
      month,
      day: Number(d),
      hour: Number(h),
      minute: Number(mi),
      second: Number(sec),
      ms: 0,
    };
    return buildDate(fields, 0n, zone, timeZone, 'RFC 2822');
  }
  return null;
}

/** Timestamp or date. Empty input is the caller's empty state, not an error. */
export function parseInput(input: string, timeZone: string): Result<Instant> {
  return parseTimestamp(input) ?? parseDate(input, timeZone) ?? err(UNRECOGNISED);
}

/* ----------------------------------------------------------------------------------------------
 * Formatting
 * --------------------------------------------------------------------------------------------*/

function yearStr(y: number): string {
  if (y >= 0 && y <= 9999) return pad(y, 4);
  return (y < 0 ? '-' : '+') + pad(y, 6);
}

/** ISO 8601 with the zone's offset, e.g. 2026-12-03T18:00:00.000+08:00. */
export function isoInZone(ms: number, timeZone: string): string {
  const f = zonedFields(ms, timeZone);
  const off = Math.round(offsetAt(ms, timeZone) / 60_000);
  const zone =
    off === 0
      ? 'Z'
      : `${off < 0 ? '-' : '+'}${pad(Math.floor(Math.abs(off) / 60))}:${pad(Math.abs(off) % 60)}`;
  return `${yearStr(f.year)}-${pad(f.month)}-${pad(f.day)}T${pad(f.hour)}:${pad(f.minute)}:${pad(f.second)}.${pad(f.ms, 3)}${zone}`;
}

/** RFC 2822 in UTC, e.g. "Thu, 03 Dec 2026 10:00:00 +0000". */
export function rfc2822(ms: number): string {
  const d = new Date(ms);
  return `${DAYS[d.getUTCDay()]}, ${pad(d.getUTCDate())} ${MONTHS[d.getUTCMonth()]} ${yearStr(d.getUTCFullYear())} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())} +0000`;
}

const RELATIVE_UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
  ['year', 31_536_000],
  ['month', 2_592_000],
  ['week', 604_800],
  ['day', 86_400],
  ['hour', 3_600],
  ['minute', 60],
  ['second', 1],
];

/** "3 days ago", "in 2 hours", "now". */
export function relative(ms: number, now: number, locale?: string): string {
  const rtf = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' });
  const diff = (ms - now) / 1000;
  for (const [unit, secs] of RELATIVE_UNITS) {
    if (Math.abs(diff) >= secs || unit === 'second') {
      return rtf.format(Math.round(diff / secs), unit);
    }
  }
  return rtf.format(0, 'second');
}

/** Wall-clock text for the date field, e.g. "2026-12-04 10:33:25" (".123" when ms ≠ 0). */
export function formatDateField(ms: number, timeZone: string): string {
  const f = zonedFields(ms, timeZone);
  const time = `${pad(f.hour)}:${pad(f.minute)}:${pad(f.second)}${f.ms ? `.${pad(f.ms, 3)}` : ''}`;
  return `${yearStr(f.year)}-${pad(f.month)}-${pad(f.day)} ${time}`;
}

/** Instant → text for the timestamp field in the chosen unit. */
export function formatTimestamp(ns: bigint, unit: Unit): string {
  return floorDiv(ns, NS_PER[unit]).toString();
}

export interface ZoneInfo {
  id: string;
  /** "Kuala Lumpur" */
  city: string;
  /** "Asia" or "America/Argentina" */
  region: string;
  /** "UTC+08:00" */
  offset: string;
  /** Text to match searches against: id, city, abbreviation and offset spellings. */
  keywords: string;
}

/** Display and search data for a zone at an instant (offsets change with DST). */
export function describeZone(id: string, ms: number): ZoneInfo {
  const parts = id.split('/');
  const city = (parts.pop() ?? id).replace(/_/g, ' ');
  const region = parts.join('/');
  const mins = Math.round(offsetAt(ms, id) / 60_000);
  const sign = mins < 0 ? '-' : '+';
  const h = Math.floor(Math.abs(mins) / 60);
  const m = Math.abs(mins) % 60;
  const offset = `UTC${sign}${pad(h)}:${pad(m)}`;
  const abbr =
    new Intl.DateTimeFormat('en-US', { timeZone: id, timeZoneName: 'short' })
      .formatToParts(ms)
      .find((p) => p.type === 'timeZoneName')?.value ?? '';
  const short = `${sign}${h}${m ? `:${pad(m)}` : ''}`;
  const keywords = [id, city, region, abbr, offset, `GMT${short}`, `UTC${short}`, short].join(' ');
  return { id, city, region, offset, keywords };
}

export interface OutputRow {
  label: string;
  value: string;
}

export interface Outputs {
  formats: OutputRow[];
  unix: (OutputRow & { unit: Unit })[];
}

export function formatInstant(instant: Instant, opts: { timeZone: string }): Outputs {
  const { ms, ns } = instant;
  return {
    formats: [
      { label: 'ISO 8601 · UTC', value: new Date(ms).toISOString() },
      { label: `ISO 8601 · ${opts.timeZone}`, value: isoInZone(ms, opts.timeZone) },
      { label: 'RFC 2822', value: rfc2822(ms) },
    ],
    unix: (Object.keys(NS_PER) as Unit[]).map((unit) => ({
      unit,
      label: unit[0]?.toUpperCase() + unit.slice(1),
      value: floorDiv(ns, NS_PER[unit]).toString(),
    })),
  };
}

/** Short label for what was detected, for the badge and status bar. */
export function describeDetected(d: Detected): string {
  if (d.kind === 'timestamp') return d.unit[0]?.toUpperCase() + d.unit.slice(1);
  return d.format;
}

export interface Readout {
  weekday: string;
  date: string;
  time: string;
  /** Short zone name from Intl, e.g. "GMT+8" or "EST". */
  zoneName: string;
  /** "+08:00", "-05:00" or "+00:00". */
  offset: string;
  /** Full sentence for copying, e.g. "Friday, December 4, 2026 at 10:33:25 AM GMT+8". */
  full: string;
}

/** The instant as a person reads it in a zone, split up for the large readout. */
export function readout(ms: number, timeZone: string, locale?: string): Readout {
  const d = new Date(ms);
  const fmt = (o: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(locale, { timeZone, ...o }).format(d);
  const zoneName =
    new Intl.DateTimeFormat(locale, { timeZone, timeZoneName: 'short' })
      .formatToParts(d)
      .find((p) => p.type === 'timeZoneName')?.value ?? timeZone;
  const off = Math.round(offsetAt(ms, timeZone) / 60_000);
  return {
    weekday: fmt({ weekday: 'long' }),
    date: fmt({ day: 'numeric', month: 'long', year: 'numeric' }),
    time: fmt({ hour: 'numeric', minute: '2-digit', second: '2-digit' }),
    zoneName,
    offset: `${off < 0 ? '-' : '+'}${pad(Math.floor(Math.abs(off) / 60))}:${pad(Math.abs(off) % 60)}`,
    full: fmt({ dateStyle: 'full', timeStyle: 'long' }),
  };
}
