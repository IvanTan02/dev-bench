import { describe, expect, it } from 'vitest';
import {
  floorDiv,
  formatInstant,
  isoInZone,
  offsetAt,
  parseDate,
  parseInput,
  parseTimestamp,
  formatDateField,
  formatTimestamp,
  describeZone,
  readout,
  relative,
  rfc2822,
  timeZoneOptions,
  unitForDigits,
  zonedToUtc,
  type Instant,
} from './logic';

const NY = 'America/New_York';
const SG = 'Asia/Singapore';

function ok(r: ReturnType<typeof parseInput> | null): Instant {
  if (!r || !r.ok)
    throw new Error(
      `expected ok, got ${JSON.stringify(r, (_, v) => (typeof v === 'bigint' ? `${v}n` : v))}`,
    );
  return r.value;
}
function errorOf(r: ReturnType<typeof parseInput> | null): string {
  if (!r || r.ok)
    throw new Error(
      `expected error, got ${JSON.stringify(r, (_, v) => (typeof v === 'bigint' ? `${v}n` : v))}`,
    );
  return r.error;
}
const iso = (r: ReturnType<typeof parseInput> | null) => new Date(ok(r).ms).toISOString();

describe('floorDiv', () => {
  it('floors toward negative infinity', () => {
    expect(floorDiv(7n, 2n)).toBe(3n);
    expect(floorDiv(-7n, 2n)).toBe(-4n);
    expect(floorDiv(-8n, 2n)).toBe(-4n);
    expect(floorDiv(7n, -2n)).toBe(-4n);
  });
});

describe('parseTimestamp', () => {
  it('picks the unit from the digit count', () => {
    expect(unitForDigits(10)).toBe('seconds');
    expect(unitForDigits(11)).toBe('seconds');
    expect(unitForDigits(13)).toBe('milliseconds');
    expect(unitForDigits(14)).toBe('milliseconds');
    expect(unitForDigits(16)).toBe('microseconds');
    expect(unitForDigits(17)).toBe('microseconds');
    expect(unitForDigits(19)).toBe('nanoseconds');
  });

  it('reads seconds, ms, µs and ns to the same instant', () => {
    for (const s of ['1796292000', '1796292000000', '1796292000000000', '1796292000000000000']) {
      expect(iso(parseTimestamp(s))).toBe('2026-12-03T10:00:00.000Z');
    }
  });

  it('keeps µs and ns exact beyond Number precision', () => {
    const v = ok(parseTimestamp('1796292000123456789'));
    expect(v.ns).toBe(1796292000123456789n);
    expect(v.ms).toBe(1796292000123);
  });

  it('handles negatives (before 1970), flooring sub-ms parts', () => {
    expect(iso(parseTimestamp('-1'))).toBe('1969-12-31T23:59:59.000Z');
    const v = ok(parseTimestamp('-1500000000000001'));
    expect(v.detected).toEqual({ kind: 'timestamp', unit: 'microseconds' });
    expect(v.ms).toBe(-1500000000001);
  });

  it('accepts fractions, separators and spaces', () => {
    expect(iso(parseTimestamp(' 1796292000.5 '))).toBe('2026-12-03T10:00:00.500Z');
    expect(iso(parseTimestamp('1_796_292_000'))).toBe('2026-12-03T10:00:00.000Z');
    expect(iso(parseTimestamp('1,796,292,000'))).toBe('2026-12-03T10:00:00.000Z');
    expect(iso(parseTimestamp('0'))).toBe('1970-01-01T00:00:00.000Z');
  });

  it('returns null for non-numbers and an error out of range', () => {
    expect(parseTimestamp('hello')).toBeNull();
    expect(parseTimestamp('2026-12-03')).toBeNull();
    expect(errorOf(parseTimestamp('9'.repeat(40)))).toMatch(/beyond the dates/);
    expect(errorOf(parseTimestamp('8640000000000001000000'))).toMatch(/beyond the dates/);
    expect(ok(parseTimestamp('8640000000000000000000')).ms).toBe(8.64e15);
    expect(ok(parseTimestamp('-8640000000000000000000')).ms).toBe(-8.64e15);
  });
});

describe('time zones', () => {
  it('computes offsets, including DST', () => {
    expect(offsetAt(Date.UTC(2026, 11, 3), SG)).toBe(8 * 3600e3);
    expect(offsetAt(Date.UTC(2026, 0, 15), NY)).toBe(-5 * 3600e3);
    expect(offsetAt(Date.UTC(2026, 6, 15), NY)).toBe(-4 * 3600e3);
  });

  const f = (y: number, mo: number, d: number, h: number, mi: number) => ({
    year: y,
    month: mo,
    day: d,
    hour: h,
    minute: mi,
    second: 0,
    ms: 0,
  });

  it('converts ordinary wall-clock times', () => {
    expect(zonedToUtc(f(2026, 12, 3, 18, 0), SG)).toEqual({ ms: Date.UTC(2026, 11, 3, 10) });
  });

  it('moves a time in the spring-forward gap ahead, with a note', () => {
    const r = zonedToUtc(f(2026, 3, 8, 2, 30), NY);
    expect(new Date(r.ms).toISOString()).toBe('2026-03-08T07:30:00.000Z'); // 03:30 EDT
    expect(r.note).toBe(
      '02:30 doesn’t exist in America/New_York (clocks skip ahead), so this is 03:30.',
    );
  });

  it('uses the earlier of two repeated times, with a note', () => {
    const r = zonedToUtc(f(2026, 11, 1, 1, 30), NY);
    expect(new Date(r.ms).toISOString()).toBe('2026-11-01T05:30:00.000Z'); // 01:30 EDT
    expect(r.note).toMatch(/happens twice/);
  });

  it('lists the system zone and UTC first without duplicates', () => {
    expect(timeZoneOptions(['Asia/Singapore', 'UTC', 'Europe/London'], SG)).toEqual([
      SG,
      'UTC',
      'Europe/London',
    ]);
  });
});

describe('parseDate', () => {
  it('reads ISO 8601 with zones', () => {
    expect(iso(parseDate('2026-12-03T10:00:00Z', SG))).toBe('2026-12-03T10:00:00.000Z');
    expect(iso(parseDate('2026-12-03T18:00:00+08:00', NY))).toBe('2026-12-03T10:00:00.000Z');
    expect(iso(parseDate('2026-12-03T05:00:00-0500', SG))).toBe('2026-12-03T10:00:00.000Z');
    expect(iso(parseDate('2026-12-03 10:00:00.123z', SG))).toBe('2026-12-03T10:00:00.123Z');
  });

  it('reads zone-less ISO dates in the selected zone', () => {
    const v = ok(parseDate('2026-12-03T18:00', SG));
    expect(new Date(v.ms).toISOString()).toBe('2026-12-03T10:00:00.000Z');
    expect(v.detected).toEqual({ kind: 'date', format: 'ISO 8601', zoned: false });
    expect(iso(parseDate('2026-12-03', SG))).toBe('2026-12-02T16:00:00.000Z');
  });

  it('keeps nanosecond fractions', () => {
    expect(ok(parseDate('1970-01-01T00:00:00.000000001Z', SG)).ns).toBe(1n);
  });

  it('reads years before 100 without shifting them to the 1900s', () => {
    expect(iso(parseDate('0050-06-01T00:00:00Z', SG))).toBe('0050-06-01T00:00:00.000Z');
  });

  it('reads RFC 2822', () => {
    expect(iso(parseDate('Thu, 03 Dec 2026 10:00:00 +0000', SG))).toBe('2026-12-03T10:00:00.000Z');
    expect(iso(parseDate('3 Dec 2026 05:00 EST', SG))).toBe('2026-12-03T10:00:00.000Z');
    expect(iso(parseDate('Thu, 03 Dec 2026 10:00:00 GMT', SG))).toBe('2026-12-03T10:00:00.000Z');
  });

  it('explains impossible dates', () => {
    expect(errorOf(parseDate('2026-02-30', SG))).toBe('February 2026 has 28 days. Check the day.');
    expect(errorOf(parseDate('2028-02-30', SG))).toBe('February 2028 has 29 days. Check the day.');
    expect(errorOf(parseDate('2026-13-01', SG))).toBe('Month 13 doesn’t exist. Use 01–12.');
    expect(errorOf(parseDate('2026-12-03T24:00', SG))).toMatch(/Hour 24/);
    expect(errorOf(parseDate('2026-12-03T10:60', SG))).toMatch(/Minute 60/);
    expect(errorOf(parseDate('2026-12-03T10:00+25:00', SG))).toMatch(/isn’t a time zone offset/);
  });

  it('returns null for other text', () => {
    expect(parseDate('next friday', SG)).toBeNull();
    expect(parseDate('12/03/2026', SG)).toBeNull();
  });
});

describe('parseInput', () => {
  it('tries timestamps, then dates, then explains', () => {
    expect(ok(parseInput('1796292000', SG)).detected.kind).toBe('timestamp');
    expect(ok(parseInput('2026-12-03', SG)).detected.kind).toBe('date');
    expect(errorOf(parseInput('hello', SG))).toMatch(/isn’t a timestamp or a date/);
  });
});

describe('formatting', () => {
  const ms = Date.UTC(2026, 11, 3, 10, 0, 0, 5);

  it('formats ISO in a zone', () => {
    expect(isoInZone(ms, SG)).toBe('2026-12-03T18:00:00.005+08:00');
    expect(isoInZone(ms, 'UTC')).toBe('2026-12-03T10:00:00.005Z');
    expect(isoInZone(ms, NY)).toBe('2026-12-03T05:00:00.005-05:00');
    expect(isoInZone(ms, 'Asia/Kolkata')).toBe('2026-12-03T15:30:00.005+05:30');
  });

  it('formats RFC 2822', () => {
    expect(rfc2822(ms)).toBe('Thu, 03 Dec 2026 10:00:00 +0000');
  });

  it('formats relative time', () => {
    const now = ms;
    expect(relative(now, now, 'en-US')).toBe('now');
    expect(relative(now - 3 * 86_400_000, now, 'en-US')).toBe('3 days ago');
    expect(relative(now + 2 * 3_600_000, now, 'en-US')).toBe('in 2 hours');
    expect(relative(now - 400 * 86_400_000, now, 'en-US')).toBe('last year');
  });

  it('produces the formats and every Unix unit', () => {
    const v = ok(parseInput('1796292000123456789', SG));
    const out = formatInstant(v, { timeZone: SG });
    expect(out.formats).toEqual([
      { label: 'ISO 8601 · UTC', value: '2026-12-03T10:00:00.123Z' },
      { label: 'ISO 8601 · Asia/Singapore', value: '2026-12-03T18:00:00.123+08:00' },
      { label: 'RFC 2822', value: 'Thu, 03 Dec 2026 10:00:00 +0000' },
    ]);
    expect(out.unix.map((r) => [r.label, r.value])).toEqual([
      ['Seconds', '1796292000'],
      ['Milliseconds', '1796292000123'],
      ['Microseconds', '1796292000123456'],
      ['Nanoseconds', '1796292000123456789'],
    ]);
  });

  it('formats the extremes without throwing', () => {
    const v = ok(parseInput('-8640000000000000', SG));
    expect(() => formatInstant(v, { timeZone: SG })).not.toThrow();
    expect(() => readout(v.ms, SG, 'en-US')).not.toThrow();
  });
});

describe('readout', () => {
  it('splits the instant into readable parts for a zone', () => {
    const r = readout(Date.UTC(2026, 11, 4, 2, 33, 25), SG, 'en-US');
    expect(r.weekday).toBe('Friday');
    expect(r.date).toBe('December 4, 2026');
    expect(r.time).toMatch(/^10:33:25\sAM$/);
    expect(r.zoneName).toBe('GMT+8');
    expect(r.offset).toBe('+08:00');
    expect(r.full).toMatch(/Friday, December 4, 2026/);
  });

  it('uses the zone’s own abbreviation and negative offsets', () => {
    const r = readout(Date.UTC(2026, 0, 15, 12), NY, 'en-US');
    expect(r.zoneName).toBe('EST');
    expect(r.offset).toBe('-05:00');
    expect(readout(0, 'UTC', 'en-US').offset).toBe('+00:00');
  });
});

describe('unit choice and field formats', () => {
  it('uses the preferred unit only for short, ambiguous numbers', () => {
    expect(iso(parseTimestamp('86400000', 'milliseconds'))).toBe('1970-01-02T00:00:00.000Z');
    expect(iso(parseTimestamp('86400000', 'seconds'))).toBe('1972-09-27T00:00:00.000Z');
    // Clear digit counts ignore the preference.
    expect(ok(parseTimestamp('1796292000', 'milliseconds')).detected).toEqual({
      kind: 'timestamp',
      unit: 'seconds',
    });
    expect(ok(parseTimestamp('1796292000000', 'seconds')).detected).toEqual({
      kind: 'timestamp',
      unit: 'milliseconds',
    });
  });

  it('formats the date field in a zone, with ms only when present', () => {
    expect(formatDateField(Date.UTC(2026, 11, 4, 2, 33, 25), SG)).toBe('2026-12-04 10:33:25');
    expect(formatDateField(Date.UTC(2026, 11, 4, 2, 33, 25, 7), SG)).toBe(
      '2026-12-04 10:33:25.007',
    );
    // The date field round-trips through parseDate.
    expect(iso(parseDate('2026-12-04 10:33:25.007', SG))).toBe('2026-12-04T02:33:25.007Z');
  });

  it('formats the timestamp field in either unit', () => {
    expect(formatTimestamp(1796292000123456789n, 'seconds')).toBe('1796292000');
    expect(formatTimestamp(1796292000123456789n, 'milliseconds')).toBe('1796292000123');
    expect(formatTimestamp(-1n, 'seconds')).toBe('-1');
  });
});

describe('describeZone', () => {
  it('splits city and region and finds the offset', () => {
    const z = describeZone('America/Argentina/Buenos_Aires', Date.UTC(2026, 0, 1));
    expect(z.city).toBe('Buenos Aires');
    expect(z.region).toBe('America/Argentina');
    expect(z.offset).toBe('UTC-03:00');
  });

  it('is searchable by abbreviation and offset spellings', () => {
    const ny = describeZone(NY, Date.UTC(2026, 0, 1));
    expect(ny.keywords).toMatch(/EST/);
    expect(ny.keywords).toMatch(/GMT-5\b/);
    const india = describeZone('Asia/Kolkata', 0);
    expect(india.offset).toBe('UTC+05:30');
    expect(india.keywords).toMatch(/\+5:30/);
    expect(describeZone('UTC', 0).city).toBe('UTC');
  });
});
