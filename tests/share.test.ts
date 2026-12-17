import { describe, expect, it } from 'vitest';
import { canShareResult, formatDuration, pace, resultStats, shareMessage } from '../src/domain/share';

describe('result cards', () => {
  it('works out pace as minutes per km', () => {
    expect(pace(5.2, 34)).toBe('6:32 /km');
    expect(pace(10, 50)).toBe('5:00 /km');
    expect(pace(3, 17.99)).toBe('6:00 /km');
    expect(pace(null, 30)).toBeNull();
    expect(pace(0.1, 600)).toBeNull();
  });

  it('formats durations', () => {
    expect(formatDuration(34)).toBe('34 min');
    expect(formatDuration(150)).toBe('2h 30m');
    expect(formatDuration(120)).toBe('2h');
  });

  it('puts distance first, then time and pace', () => {
    const result = resultStats({ sport: 'running', distanceKm: 5.2, durationMinutes: 34 });
    expect(result.headline).toBe('5.20');
    expect(result.unit).toBe('KM');
    expect(result.stats.map((stat) => stat.label)).toEqual(['Time', 'Pace', 'Sport']);
  });

  it('uses minutes when there is no distance', () => {
    const result = resultStats({ sport: 'zumba', distanceKm: null, durationMinutes: 45 });
    expect(result.headline).toBe('45');
    expect(result.unit).toBe('MIN');
  });

  it('only offers a card for activities with numbers', () => {
    expect(canShareResult({ kind: 'activity', distanceKm: 5, durationMinutes: null })).toBe(true);
    expect(canShareResult({ kind: 'activity', distanceKm: null, durationMinutes: null })).toBe(false);
    expect(canShareResult({ kind: 'note', distanceKm: 5, durationMinutes: 30 })).toBe(false);
  });

  it('writes a share message that never claims a timed result', () => {
    const message = shareMessage({ sport: 'running', distanceKm: 5.2, durationMinutes: 34 }, 'https://example.test/post/1');
    expect(message).toBe('I logged 5.20 km of running on MOVA (34 min · 6:32 /km). Move with me: https://example.test/post/1');
    expect(shareMessage({ sport: 'running', distanceKm: 5.2, durationMinutes: null }, null)).toBe('I logged 5.20 km of running on MOVA.');
  });
});
