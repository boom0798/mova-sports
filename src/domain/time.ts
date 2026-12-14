export interface WallTime {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
}

function zoneOffsetMs(instant: Date, timeZone: string): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).formatToParts(instant);
  const bag: Record<string, string> = {};
  for (const part of parts) bag[part.type] = part.value;
  const hour = bag.hour === '24' ? '0' : bag.hour;
  const asUtc = Date.UTC(
    Number(bag.year),
    Number(bag.month) - 1,
    Number(bag.day),
    Number(hour),
    Number(bag.minute),
    Number(bag.second),
  );
  return asUtc - instant.getTime();
}

/** Interpret a wall-clock time in `timeZone` and return a UTC Date. */
export function zonedWallTimeToUtc(wall: WallTime, timeZone: string): Date {
  const guess = Date.UTC(wall.year, wall.month - 1, wall.day, wall.hour, wall.minute, 0);
  const first = guess - zoneOffsetMs(new Date(guess), timeZone);
  const second = guess - zoneOffsetMs(new Date(first), timeZone);
  return new Date(second);
}

export function parseWallInput(value: string, timeZone: string): Date {
  const match = value.trim().match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})$/);
  if (!match) {
    throw new Error('Use YYYY-MM-DD HH:mm in the event timezone.');
  }
  return zonedWallTimeToUtc(
    {
      year: Number(match[1]),
      month: Number(match[2]),
      day: Number(match[3]),
      hour: Number(match[4]),
      minute: Number(match[5]),
    },
    timeZone,
  );
}

export function formatWhen(iso: string, timeZone: string): string {
  const when = new Intl.DateTimeFormat('en-PH', {
    timeZone,
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(iso));
  const zone = timeZone === 'Asia/Manila' ? 'PHT' : timeZone;
  return `${when} · ${zone}`;
}

export function addDays(now: Date, days: number, hour: number, minute: number, timeZone = 'Asia/Manila'): string {
  const local = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
  const [year, month, day] = local.split('-').map(Number) as [number, number, number];
  const utcNoon = zonedWallTimeToUtc({ year, month, day, hour: 12, minute: 0 }, timeZone);
  const shifted = new Date(utcNoon.getTime() + days * 24 * 60 * 60 * 1000);
  const next = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(shifted);
  const [y, m, d] = next.split('-').map(Number) as [number, number, number];
  return zonedWallTimeToUtc({ year: y, month: m, day: d, hour, minute }, timeZone).toISOString();
}

export const TIMEZONES = ['Asia/Manila', 'Asia/Singapore', 'UTC'] as const;
