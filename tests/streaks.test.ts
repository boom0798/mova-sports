import { describe, expect, it } from 'vitest';
import { badges, streakMilestone, streakNudge, weekOf, weeklyStreak } from '../src/domain/streaks';

// Tuesday 15 Dec 2026, 10:00 in Manila.
const now = new Date('2026-12-15T02:00:00Z');

describe('weekly streaks', () => {
  it('starts weeks on Monday', () => {
    expect(weekOf('2026-12-15')).toBe('2026-12-14');
    expect(weekOf('2026-12-14')).toBe('2026-12-14');
    expect(weekOf('2026-12-13')).toBe('2026-12-07');
  });

  it('counts weeks in a row, including this week once it counts', () => {
    const streak = weeklyStreak(['2026-12-15', '2026-12-09', '2026-12-01', '2026-11-20'], now);
    expect(streak.weeks).toBe(3);
    expect(streak.thisWeekDone).toBe(true);
    expect(streak.recent).toHaveLength(8);
    expect(streak.recent[7]).toEqual({ week: '2026-12-14', active: true, current: true });
  });

  it('keeps a streak alive while this week still has time', () => {
    const streak = weeklyStreak(['2026-12-10', '2026-12-02'], now);
    expect(streak.weeks).toBe(2);
    expect(streak.thisWeekDone).toBe(false);
    expect(streakNudge(streak)).toBe('Move once before Sunday ends to keep your 2-week streak.');
  });

  it('breaks after a missed week, but remembers the best run', () => {
    const streak = weeklyStreak(['2026-11-30', '2026-11-23', '2026-11-16', '2026-11-09'], now);
    expect(streak.weeks).toBe(0);
    expect(streak.best).toBe(4);
    expect(streakNudge(streak)).toBe('Join a session or log an activity this week to start a streak.');
  });

  it('uses Manila days, not UTC', () => {
    // 23:30 UTC on Sunday 13 Dec is Monday 14 Dec in Manila.
    const streak = weeklyStreak([], new Date('2026-12-13T23:30:00Z'));
    expect(streak.recent[7]?.week).toBe('2026-12-14');
  });
});

describe('badges', () => {
  const base = { sessionsAttended: 0, sessionsHosted: 0, totalKm: 0, sports: [], peopleMet: 0, bestStreak: 0 };

  it('earns nothing on day one and shows progress', () => {
    const list = badges(base);
    expect(list.every((badge) => !badge.earned)).toBe(true);
    expect(list).toHaveLength(9);
  });

  it('earns badges from real numbers and puts earned first', () => {
    const list = badges({ ...base, sessionsAttended: 13, sessionsHosted: 1, totalKm: 12.5, sports: ['running', 'basketball', 'running'], peopleMet: 40, bestStreak: 2 });
    const earned = list.filter((badge) => badge.earned).map((badge) => badge.id);
    expect(earned.sort()).toEqual(['connector', 'first-move', 'host', 'regular', 'ten-k'].sort());
    expect(list[0]?.earned).toBe(true);
    const squad = list.find((badge) => badge.id === 'squad');
    expect(squad?.value).toBe(13);
    expect(list.find((badge) => badge.id === 'all-rounder')?.value).toBe(2);
  });

  it('caps progress at the goal', () => {
    expect(badges({ ...base, totalKm: 80 }).find((badge) => badge.id === 'ten-k')?.value).toBe(10);
  });
});

describe('streak milestones', () => {
  it('marks the biggest milestone reached and the next one', () => {
    expect(streakMilestone(3)).toEqual({ reached: null, next: 4 });
    expect(streakMilestone(4)).toEqual({ reached: 4, next: 8 });
    expect(streakMilestone(13)).toEqual({ reached: 12, next: 26 });
    expect(streakMilestone(60)).toEqual({ reached: 52, next: null });
  });
});
