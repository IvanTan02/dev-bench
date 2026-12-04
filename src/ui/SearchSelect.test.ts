import { describe, expect, it } from 'vitest';
import { matchesQuery } from './SearchSelect';

const kl = {
  value: 'Asia/Kuala_Lumpur',
  label: 'Kuala Lumpur',
  detail: 'Asia',
  meta: 'UTC+08:00',
  keywords: 'GMT+8',
};

describe('matchesQuery', () => {
  it('matches every word, case-insensitively, across all fields', () => {
    expect(matchesQuery(kl, '')).toBe(true);
    expect(matchesQuery(kl, 'kuala')).toBe(true);
    expect(matchesQuery(kl, 'asia lumpur')).toBe(true);
    expect(matchesQuery(kl, 'gmt+8')).toBe(true);
    expect(matchesQuery(kl, 'kuala_lumpur')).toBe(true);
    expect(matchesQuery(kl, 'tokyo')).toBe(false);
    expect(matchesQuery(kl, 'asia tokyo')).toBe(false);
  });
});
