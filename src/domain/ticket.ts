import type { EventItem } from './types';

/** Weekday, day and month of an event in its own time zone, for the date block on a ticket. */
export function dateParts(iso: string, timeZone: string): { weekday: string; day: string; month: string; time: string } {
  const date = new Date(iso);
  const part = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('en-PH', { timeZone, ...options }).format(date);
  return {
    weekday: part({ weekday: 'short' }).toUpperCase(),
    day: part({ day: 'numeric' }),
    month: part({ month: 'short' }).toUpperCase(),
    time: part({ hour: 'numeric', minute: '2-digit' }),
  };
}

/** True while a session is being played: from its start until its length (90 minutes if unknown) has passed. Never for a TBD session. */
export function isLive(event: Pick<EventItem, 'startsAt' | 'durationMinutes'> & { dateTbd?: boolean }, now: Date = new Date()): boolean {
  // A session still waiting for a date only has a stand-in start time.
  if (event.dateTbd) return false;
  const start = new Date(event.startsAt).getTime();
  if (Number.isNaN(start)) return false;
  const end = start + (event.durationMinutes ?? 90) * 60_000;
  return now.getTime() >= start && now.getTime() < end;
}

/** How full a session is, from 0 to 1, and the words that go with it. */
export function seatStatus(event: Pick<EventItem, 'capacity' | 'goingCount' | 'myStatus'>): { filled: number; label: string; tone: 'mine' | 'full' | 'low' | 'open' } {
  const capacity = Math.max(event.capacity, 1);
  const filled = Math.min(event.goingCount / capacity, 1);
  const open = Math.max(event.capacity - event.goingCount, 0);
  if (event.myStatus === 'going') return { filled, label: "You're going", tone: 'mine' };
  if (event.myStatus === 'waitlist') return { filled, label: "You're on the waitlist", tone: 'mine' };
  if (open === 0) return { filled, label: 'Full · join the waitlist', tone: 'full' };
  if (open <= 3) return { filled, label: `Only ${open} ${open === 1 ? 'spot' : 'spots'} left`, tone: 'low' };
  return { filled, label: `${open} spots left`, tone: 'open' };
}
