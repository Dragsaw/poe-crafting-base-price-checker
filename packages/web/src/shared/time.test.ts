import { DAY_MS, HOUR_MS, MINUTE_MS } from '@poe/core';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { calendarDate, compactAge, reasonAge, relativeAge } from './time';

describe('relativeAge', () => {
  it('steps the relative age through minutes, hours and days, singular at one', () => {
    expect(relativeAge(0)).toBe('< 1 minute ago');
    expect(relativeAge(59_999)).toBe('< 1 minute ago');
    expect(relativeAge(-5 * MINUTE_MS)).toBe('< 1 minute ago');
    expect(relativeAge(MINUTE_MS)).toBe('1 minute ago');
    expect(relativeAge(59 * MINUTE_MS)).toBe('59 minutes ago');
    expect(relativeAge(60 * MINUTE_MS)).toBe('1 hour ago');
    expect(relativeAge(23 * 60 * MINUTE_MS + 59 * MINUTE_MS)).toBe('23 hours ago');
    expect(relativeAge(24 * 60 * MINUTE_MS)).toBe('1 day ago');
    expect(relativeAge(9 * 24 * 60 * MINUTE_MS)).toBe('9 days ago');
  });
});

describe('reasonAge', () => {
  it('steps a reason age through min, hours and days, rounded down; min never pluralises', () => {
    expect(reasonAge(0)).toBe('0 min ago');
    expect(reasonAge(MINUTE_MS)).toBe('1 min ago');
    expect(reasonAge(59 * MINUTE_MS)).toBe('59 min ago');
    expect(reasonAge(60 * MINUTE_MS)).toBe('1 hour ago');
    expect(reasonAge(4 * HOUR_MS)).toBe('4 hours ago');
    expect(reasonAge(1439 * MINUTE_MS)).toBe('23 hours ago');
    expect(reasonAge(1440 * MINUTE_MS)).toBe('1 day ago');
    expect(reasonAge((2 * 1440 + 59) * MINUTE_MS)).toBe('2 days ago');
  });
});

describe('compactAge', () => {
  it('steps the sync button age through just now, minutes, hours and days, rounded down', () => {
    expect(compactAge(0)).toBe('just now');
    expect(compactAge(59_999)).toBe('just now');
    expect(compactAge(-5 * MINUTE_MS)).toBe('just now');
    expect(compactAge(MINUTE_MS)).toBe('1m ago');
    expect(compactAge(40 * MINUTE_MS + 59_999)).toBe('40m ago');
    expect(compactAge(HOUR_MS - 1)).toBe('59m ago');
    expect(compactAge(HOUR_MS)).toBe('1h ago');
    expect(compactAge(DAY_MS - 1)).toBe('23h ago');
    expect(compactAge(DAY_MS)).toBe('1d ago');
    expect(compactAge(9 * DAY_MS + HOUR_MS)).toBe('9d ago');
  });
});

describe('calendarDate', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it.each([
    ['2026-12-20T09:30:00Z', '20 Dec 2026'],
    ['2026-09-26T10:00:08.500Z', '26 Sep 2026'],
    // One digit, no leading zero.
    ['2027-01-05T12:00:00Z', '5 Jan 2027'],
  ])('prints %s as %s', (iso, text) => {
    expect(calendarDate(iso)).toBe(text);
  });

  it.each(['Pacific/Kiritimati', 'America/Los_Angeles'])('keeps the UTC day near midnight on a computer in %s', (zone) => {
    vi.stubEnv('TZ', zone);
    // CI runs in UTC, where a local date would pass unseen.
    expect(new Date('2026-06-01T00:00:00Z').getTimezoneOffset()).not.toBe(0);
    expect(calendarDate('2026-05-31T23:59:59.999Z')).toBe('31 May 2026');
    expect(calendarDate('2026-06-01T00:00:00Z')).toBe('1 Jun 2026');
  });
});
