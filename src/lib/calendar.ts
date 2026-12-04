/*
 * Calendar maths for date pickers. Pure and zone-free: it works on wall-clock dates
 * (year, month 1–12, day). Converting to an instant is the caller's job.
 */

export interface YMD {
  year: number;
  month: number; // 1–12
  day: number;
}

export interface DayCell extends YMD {
  inMonth: boolean;
}

/** Days since 1970-01-01 for a calendar date (years 0–99 are not shifted to the 1900s). */
function toDays({ year, month, day }: YMD): number {
  const d = new Date(0);
  d.setUTCFullYear(year, month - 1, day);
  return Math.floor(d.getTime() / 86_400_000);
}

function fromDays(days: number): YMD {
  const d = new Date(days * 86_400_000);
  return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate() };
}

/** Midnight UTC on that date, for formatting with Intl (`timeZone: 'UTC'`). */
export function toUtcDate(date: YMD): Date {
  return new Date(toDays(date) * 86_400_000);
}

export function addDays(date: YMD, delta: number): YMD {
  return fromDays(toDays(date) + delta);
}

/** Moves by whole months, clamping the day (Jan 31 + 1 month → Feb 28/29). */
export function addMonths(date: YMD, delta: number): YMD {
  const index = date.year * 12 + (date.month - 1) + delta;
  const year = Math.floor(index / 12);
  const month = index - year * 12 + 1;
  return { year, month, day: Math.min(date.day, daysInMonth(year, month)) };
}

export function daysInMonth(year: number, month: number): number {
  return fromDays(toDays({ year, month: month + 1, day: 1 }) - 1).day;
}

/** 0 = Sunday … 6 = Saturday. */
export function weekday(date: YMD): number {
  return (((toDays(date) + 4) % 7) + 7) % 7; // 1970-01-01 was a Thursday
}

export function sameDay(a: YMD | null | undefined, b: YMD | null | undefined): boolean {
  return !!a && !!b && a.year === b.year && a.month === b.month && a.day === b.day;
}

/** Six full weeks (42 cells) covering the month, starting on `weekStartsOn` (0 = Sunday). */
export function monthGrid(year: number, month: number, weekStartsOn = 0): DayCell[] {
  const first = { year, month, day: 1 };
  const lead = (weekday(first) - weekStartsOn + 7) % 7;
  const start = toDays(first) - lead;
  return Array.from({ length: 42 }, (_, i) => {
    const d = fromDays(start + i);
    return { ...d, inMonth: d.month === month && d.year === year };
  });
}
