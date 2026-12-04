import { describe, expect, it } from 'vitest';
import {
  addDays,
  addMonths,
  daysInMonth,
  monthGrid,
  sameDay,
  toUtcDate,
  weekday,
} from './calendar';

describe('calendar', () => {
  it('knows month lengths, including leap years', () => {
    expect(daysInMonth(2026, 2)).toBe(28);
    expect(daysInMonth(2028, 2)).toBe(29);
    expect(daysInMonth(2100, 2)).toBe(28);
    expect(daysInMonth(2000, 2)).toBe(29);
    expect(daysInMonth(2026, 12)).toBe(31);
  });

  it('finds the weekday', () => {
    expect(weekday({ year: 1970, month: 1, day: 1 })).toBe(4);
    expect(weekday({ year: 2026, month: 12, day: 4 })).toBe(5);
    expect(weekday({ year: 1969, month: 12, day: 31 })).toBe(3);
  });

  it('adds days and months across boundaries', () => {
    expect(addDays({ year: 2026, month: 12, day: 31 }, 1)).toEqual({
      year: 2027,
      month: 1,
      day: 1,
    });
    expect(addDays({ year: 2026, month: 3, day: 1 }, -1)).toEqual({
      year: 2026,
      month: 2,
      day: 28,
    });
    expect(addMonths({ year: 2026, month: 1, day: 31 }, 1)).toEqual({
      year: 2026,
      month: 2,
      day: 28,
    });
    expect(addMonths({ year: 2026, month: 1, day: 15 }, -1)).toEqual({
      year: 2025,
      month: 12,
      day: 15,
    });
    expect(addMonths({ year: 2026, month: 12, day: 1 }, 13)).toEqual({
      year: 2028,
      month: 1,
      day: 1,
    });
  });

  it('builds a six-week grid starting on the chosen weekday', () => {
    const sun = monthGrid(2026, 12, 0);
    expect(sun).toHaveLength(42);
    expect(sun[0]).toEqual({ year: 2026, month: 11, day: 29, inMonth: false });
    expect(sun[2]).toEqual({ year: 2026, month: 12, day: 1, inMonth: true });
    const mon = monthGrid(2026, 12, 1);
    expect(mon[0]).toEqual({ year: 2026, month: 11, day: 30, inMonth: false });
    expect(mon.filter((c) => c.inMonth)).toHaveLength(31);
  });

  it('compares days', () => {
    expect(sameDay({ year: 1, month: 2, day: 3 }, { year: 1, month: 2, day: 3 })).toBe(true);
    expect(sameDay({ year: 1, month: 2, day: 3 }, null)).toBe(false);
  });
});

describe('toUtcDate', () => {
  it('returns midnight UTC, without shifting early years', () => {
    expect(toUtcDate({ year: 2026, month: 12, day: 4 }).toISOString()).toBe(
      '2026-12-04T00:00:00.000Z',
    );
    expect(toUtcDate({ year: 50, month: 1, day: 1 }).getUTCFullYear()).toBe(50);
  });
});
