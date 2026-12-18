import { dayKey } from './meetups';
import type { Sport } from './types';

const DAY = 24 * 60 * 60 * 1000;

/** The Monday that starts the week holding this YYYY-MM-DD day, as YYYY-MM-DD. */
export function weekOf(key: string): string {
  const date = new Date(`${key}T00:00:00Z`);
  const offset = (date.getUTCDay() + 6) % 7;
  return new Date(date.getTime() - offset * DAY).toISOString().slice(0, 10);
}

function shiftWeek(week: string, weeks: number): string {
  return new Date(new Date(`${week}T00:00:00Z`).getTime() + weeks * 7 * DAY).toISOString().slice(0, 10);
}

export interface Streak {
  /** Weeks in a row with at least one active day. */
  weeks: number;
  /** Whether this week already counts. */
  thisWeekDone: boolean;
  /** The last eight weeks, oldest first, for the strip on the profile. */
  recent: { week: string; active: boolean; current: boolean }[];
  best: number;
}

/**
 * A weekly streak, like Strava's: any session or logged activity in a Monday-to-Sunday week keeps it going.
 * The current week doesn't break it until it ends, so a streak stays alive while there's still time.
 */
export function weeklyStreak(activeDays: Iterable<string>, now: Date, timeZone = 'Asia/Manila'): Streak {
  const weeks = new Set<string>();
  for (const key of activeDays) weeks.add(weekOf(key));
  const current = weekOf(dayKey(now.toISOString(), timeZone));
  const thisWeekDone = weeks.has(current);
  let count = 0;
  let cursor = thisWeekDone ? current : shiftWeek(current, -1);
  while (weeks.has(cursor)) {
    count += 1;
    cursor = shiftWeek(cursor, -1);
  }
  const sorted = [...weeks].sort();
  let best = 0;
  let run = 0;
  let previous: string | null = null;
  for (const week of sorted) {
    run = previous && shiftWeek(previous, 1) === week ? run + 1 : 1;
    best = Math.max(best, run);
    previous = week;
  }
  const recent = Array.from({ length: 8 }, (_, index) => {
    const week = shiftWeek(current, index - 7);
    return { week, active: weeks.has(week), current: week === current };
  });
  return { weeks: count, thisWeekDone, recent, best: Math.max(best, count) };
}

export interface BadgeInput {
  sessionsAttended: number;
  sessionsHosted: number;
  totalKm: number;
  sports: Sport[];
  peopleMet: number;
  bestStreak: number;
}

export interface Badge {
  id: string;
  title: string;
  detail: string;
  icon: 'footsteps' | 'repeat' | 'people' | 'megaphone' | 'trail-sign' | 'map' | 'flame' | 'compass' | 'trophy';
  value: number;
  goal: number;
  earned: boolean;
}

const BADGES: { id: string; title: string; detail: string; icon: Badge['icon']; goal: number; measure: (input: BadgeInput) => number }[] = [
  { id: 'first-move', title: 'First move', detail: 'Join a session or log an activity', icon: 'footsteps', goal: 1, measure: (input) => input.sessionsAttended + (input.totalKm > 0 ? 1 : 0) },
  { id: 'regular', title: 'Regular', detail: 'Show up to 5 sessions', icon: 'repeat', goal: 5, measure: (input) => input.sessionsAttended },
  { id: 'squad', title: 'Squad goals', detail: 'Show up to 25 sessions', icon: 'trophy', goal: 25, measure: (input) => input.sessionsAttended },
  { id: 'host', title: 'Host', detail: 'Host your first session', icon: 'megaphone', goal: 1, measure: (input) => input.sessionsHosted },
  { id: 'ten-k', title: '10K club', detail: 'Log 10 km in total', icon: 'trail-sign', goal: 10, measure: (input) => input.totalKm },
  { id: 'fifty-k', title: '50K club', detail: 'Log 50 km in total', icon: 'map', goal: 50, measure: (input) => input.totalKm },
  { id: 'on-fire', title: 'On fire', detail: 'Keep a 4-week streak', icon: 'flame', goal: 4, measure: (input) => input.bestStreak },
  { id: 'all-rounder', title: 'All-rounder', detail: 'Play 3 different sports', icon: 'compass', goal: 3, measure: (input) => new Set(input.sports).size },
  { id: 'connector', title: 'Connector', detail: 'Meet 20 people at sessions', icon: 'people', goal: 20, measure: (input) => input.peopleMet },
];

/** Every badge with progress. Earned ones come first, then the closest to earning. */
export function badges(input: BadgeInput): Badge[] {
  return BADGES.map((badge) => {
    const value = Math.max(0, badge.measure(input));
    return { id: badge.id, title: badge.title, detail: badge.detail, icon: badge.icon, goal: badge.goal, value: Math.min(value, badge.goal), earned: value >= badge.goal };
  }).sort((a, b) => Number(b.earned) - Number(a.earned) || b.value / b.goal - a.value / a.goal);
}

/** One line under the streak that says what to do next. */
/** Streak lengths worth marking in gold. */
export const STREAK_MILESTONES = [4, 8, 12, 26, 52] as const;

/** The biggest milestone a streak has reached, if any, and the next one to aim for. */
export function streakMilestone(weeks: number): { reached: number | null; next: number | null } {
  const reached = [...STREAK_MILESTONES].reverse().find((goal) => weeks >= goal) ?? null;
  const next = STREAK_MILESTONES.find((goal) => weeks < goal) ?? null;
  return { reached, next };
}

export function streakNudge(streak: Streak): string {
  if (streak.weeks === 0) return 'Join a session or log an activity this week to start a streak.';
  if (streak.thisWeekDone) return `This week counts. Keep moving next week to make it ${streak.weeks + 1}.`;
  return `Move once before Sunday ends to keep your ${streak.weeks}-week streak.`;
}
