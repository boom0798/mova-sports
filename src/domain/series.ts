import { hourLabel } from './courts';
import { dateParts } from './ticket';
import { formatWhen, zonedWallTimeToUtc } from './time';
import type { EventItem } from './types';

/** Weekly sessions a host can make in one go, and the most a series may ever hold. */
export const REPEAT_CHOICES = [4, 8, 12] as const;
export const MAX_REPEAT_WEEKS = 12;
export const MAX_SERIES_WEEKS = 26;
export const EXTEND_WEEKS = 4;

export const TBD_SHORT = 'Date TBD';
export const TBD_LONG = 'Date to be decided';

const DAY_MS = 24 * 60 * 60 * 1000;

/** Start times a host can pick, every half hour from 4:00 AM to 9:30 PM. */
export const SESSION_TIMES = Array.from({ length: 36 }, (_, index) => {
  const hour = 4 + Math.floor(index / 2);
  const half = index % 2 === 1;
  return {
    value: `${String(hour).padStart(2, '0')}:${half ? '30' : '00'}`,
    label: half ? hourLabel(hour).replace(':00', ':30') : hourLabel(hour),
  };
});

interface LocalParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
}

function localParts(iso: string, timeZone: string): LocalParts {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).formatToParts(new Date(iso));
  const bag: Record<string, string> = {};
  for (const part of parts) bag[part.type] = part.value;
  return {
    year: Number(bag.year),
    month: Number(bag.month),
    day: Number(bag.day),
    hour: bag.hour === '24' ? 0 : Number(bag.hour),
    minute: Number(bag.minute),
  };
}

/** A calendar date moved by whole days, without touching the clock. */
function shiftDate(year: number, month: number, day: number, days: number): { year: number; month: number; day: number } {
  const moved = new Date(Date.UTC(year, month - 1, day) + days * DAY_MS);
  return { year: moved.getUTCFullYear(), month: moved.getUTCMonth() + 1, day: moved.getUTCDate() };
}

function isoDay(date: { year: number; month: number; day: number }): string {
  return `${date.year}-${String(date.month).padStart(2, '0')}-${String(date.day).padStart(2, '0')}`;
}

/**
 * Start times for `weeks` weekly sessions, the first one at `firstIso`.
 * Each one keeps the same wall-clock time in the session's own time zone,
 * so a 6:30 PM session stays at 6:30 PM even where clocks change.
 */
export function weeklyStarts(firstIso: string, weeks: number, timeZone: string): string[] {
  const first = localParts(firstIso, timeZone);
  const firstMs = new Date(firstIso).getTime();
  const seconds = ((firstMs % 60_000) + 60_000) % 60_000;
  return Array.from({ length: Math.max(0, Math.floor(weeks)) }, (_, index) => {
    if (index === 0) return new Date(firstMs).toISOString();
    const date = shiftDate(first.year, first.month, first.day, index * 7);
    return new Date(zonedWallTimeToUtc({ ...date, hour: first.hour, minute: first.minute }, timeZone).getTime() + seconds).toISOString();
  });
}

/** The next `weeks` start times after the last session of a series. */
export function extensionStarts(lastIso: string, weeks: number, timeZone: string): string[] {
  return weeklyStarts(lastIso, weeks + 1, timeZone).slice(1);
}

/** A problem with how many weeks a new series should run, or null when it is fine. */
export function repeatProblem(weeks: number): string | null {
  if (!Number.isInteger(weeks) || weeks < 1 || weeks > MAX_REPEAT_WEEKS) return `Pick between 1 and ${MAX_REPEAT_WEEKS} weeks.`;
  return null;
}

/** A problem with adding `weeks` more sessions to a series that has `current`, or null. */
export function extendProblem(current: number, weeks: number): string | null {
  if (!Number.isInteger(weeks) || weeks < 1 || weeks > MAX_REPEAT_WEEKS) return `Add between 1 and ${MAX_REPEAT_WEEKS} weeks at a time.`;
  if (current + weeks > MAX_SERIES_WEEKS) {
    const room = Math.max(0, MAX_SERIES_WEEKS - current);
    return room === 0
      ? `A weekly series can run up to ${MAX_SERIES_WEEKS} weeks. Start a new one to keep going.`
      : `A weekly series can run up to ${MAX_SERIES_WEEKS} weeks. You can add ${room} more.`;
  }
  return null;
}

/** "Every Saturday · week 3 of 8". */
export function seriesLabel(startsAt: string, timeZone: string, index: number, count: number): string {
  const weekday = new Intl.DateTimeFormat('en-PH', { timeZone, weekday: 'long' }).format(new Date(startsAt));
  return `Every ${weekday} · week ${index} of ${count}`;
}

/** Mondays from the current week on, as YYYY-MM-DD in the time zone, for the target-week picker. */
export function upcomingWeeks(now: Date, count: number, timeZone = 'Asia/Manila'): { value: string; label: string }[] {
  const today = localParts(now.toISOString(), timeZone);
  const weekday = new Date(Date.UTC(today.year, today.month - 1, today.day)).getUTCDay();
  const monday = shiftDate(today.year, today.month, today.day, -((weekday + 6) % 7));
  return Array.from({ length: count }, (_, index) => {
    const start = shiftDate(monday.year, monday.month, monday.day, index * 7);
    const end = shiftDate(start.year, start.month, start.day, 6);
    const range = weekRange(start, end);
    const label = index === 0 ? `This week · ${range}` : index === 1 ? `Next week · ${range}` : range;
    return { value: isoDay(start), label };
  });
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function weekRange(start: { month: number; day: number }, end: { month: number; day: number }): string {
  const from = `${MONTHS[start.month - 1]} ${start.day}`;
  return start.month === end.month ? `${from} – ${end.day}` : `${from} – ${MONTHS[end.month - 1]} ${end.day}`;
}

/**
 * The stand-in start time kept for a session whose date is still to be decided:
 * the last minute of the target week (Monday `weekStart` plus six days, 11:59 PM local).
 * It only keeps sorting and filtering working. Never show it as a real date.
 */
export function tbdPlaceholder(weekStart: string, timeZone = 'Asia/Manila'): string {
  const match = weekStart.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) throw new Error('Pick the week you are aiming for.');
  const end = shiftDate(Number(match[1]), Number(match[2]), Number(match[3]), 6);
  return zonedWallTimeToUtc({ ...end, hour: 23, minute: 59 }, timeZone).toISOString();
}

/** The Monday of the target week a stand-in start time belongs to. */
function targetMonday(placeholderIso: string, timeZone: string): { year: number; month: number; day: number } {
  const local = localParts(placeholderIso, timeZone);
  const weekday = new Date(Date.UTC(local.year, local.month - 1, local.day)).getUTCDay();
  return shiftDate(local.year, local.month, local.day, -((weekday + 6) % 7));
}

/** The Monday (YYYY-MM-DD) of the target week of a TBD session. */
export function targetWeekStart(placeholderIso: string, timeZone: string): string {
  return isoDay(targetMonday(placeholderIso, timeZone));
}

/** "Week of Dec 21", from the stand-in start time of a TBD session. */
export function targetWeekLabel(placeholderIso: string, timeZone: string): string {
  const monday = targetMonday(placeholderIso, timeZone);
  return `Week of ${MONTHS[monday.month - 1]} ${monday.day}`;
}

type Dated = Pick<EventItem, 'startsAt' | 'timezone' | 'dateTbd'>;

/** One line for when a session happens: the real date, or "Date TBD · week of Dec 21". */
export function whenLabel(event: Dated): string {
  if (event.dateTbd) return `${TBD_SHORT} · ${targetWeekLabel(event.startsAt, event.timezone).replace('Week', 'week')}`;
  return formatWhen(event.startsAt, event.timezone);
}

/** The date block on a ticket. A TBD session shows "TBD" over the target week's month. */
export function ticketDate(event: Dated): { weekday: string; day: string; month: string; time: string } {
  if (!event.dateTbd) return dateParts(event.startsAt, event.timezone);
  const monday = targetMonday(event.startsAt, event.timezone);
  return { weekday: 'DATE', day: 'TBD', month: (MONTHS[monday.month - 1] ?? '').toUpperCase(), time: 'Time to be decided' };
}

/** Dated sessions first, soonest first; sessions still waiting for a date after them. */
export function sortUpcoming<T extends Pick<EventItem, 'startsAt' | 'dateTbd'>>(events: T[]): T[] {
  return [...events].sort((a, b) => Number(a.dateTbd) - Number(b.dateTbd) || a.startsAt.localeCompare(b.startsAt));
}

/** Keeps only the first session of each weekly series, so a list does not show eight near-identical cards. */
export function collapseSeries<T extends Pick<EventItem, 'seriesId'>>(events: T[]): T[] {
  const seen = new Set<string>();
  return events.filter((event) => {
    if (!event.seriesId) return true;
    if (seen.has(event.seriesId)) return false;
    seen.add(event.seriesId);
    return true;
  });
}

/** Check-in only opens once a session has a real date. */
export function checkInProblem(event: Pick<EventItem, 'dateTbd'>): string | null {
  return event.dateTbd ? 'Check-in opens once the host sets the date.' : null;
}
