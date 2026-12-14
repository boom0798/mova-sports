export type RsvpState = 'going' | 'waitlist' | 'cancelled';

export interface RsvpRow {
  eventId: string;
  userId: string;
  status: RsvpState;
  waitlistPosition: number | null;
  token: string | null;
  updatedAt: string;
  /** MOVA Plus members sit ahead of the regular waitlist. */
  priority?: boolean;
}

export interface RsvpEvent {
  id: string;
  capacity: number;
}

export interface RsvpOutcome {
  rows: RsvpRow[];
  row: RsvpRow;
  promoted: RsvpRow | null;
}

function goingCount(rows: RsvpRow[], eventId: string): number {
  return rows.filter((row) => row.eventId === eventId && row.status === 'going').length;
}

function replaceRow(rows: RsvpRow[], next: RsvpRow): RsvpRow[] {
  const rest = rows.filter((row) => !(row.eventId === next.eventId && row.userId === next.userId));
  return [...rest, next];
}

/**
 * Transactional RSVP. Same rules as public.rsvp_event:
 * an existing active RSVP is returned unchanged; otherwise the player
 * is going when capacity remains, or last on the waitlist.
 */
export function applyRsvp(
  rows: RsvpRow[],
  event: RsvpEvent,
  userId: string,
  now: string,
  nonce: string,
): RsvpOutcome {
  if (!Number.isInteger(event.capacity) || event.capacity < 1) {
    throw new Error('Capacity must be a whole number of at least 1.');
  }
  const current = rows.find((row) => row.eventId === event.id && row.userId === userId);
  if (current && current.status !== 'cancelled') {
    return { rows, row: current, promoted: null };
  }
  const open = goingCount(rows, event.id) < event.capacity;
  const maxPos = rows
    .filter((row) => row.eventId === event.id && row.status === 'waitlist')
    .reduce((max, row) => Math.max(max, row.waitlistPosition ?? 0), 0);
  const row: RsvpRow = open
    ? {
        eventId: event.id,
        userId,
        status: 'going',
        waitlistPosition: null,
        token: `mova1.${event.id}.${userId}.${nonce}`,
        updatedAt: now,
      }
    : {
        eventId: event.id,
        userId,
        status: 'waitlist',
        waitlistPosition: maxPos + 1,
        token: null,
        updatedAt: now,
      };
  return { rows: replaceRow(rows, row), row, promoted: null };
}

/** Cancel an RSVP. If a going spot opens, the earliest waitlist row is promoted. */
export function cancelRsvp(
  rows: RsvpRow[],
  eventId: string,
  userId: string,
  now: string,
  nonce: string,
): RsvpOutcome {
  const current = rows.find((row) => row.eventId === eventId && row.userId === userId);
  if (!current || current.status === 'cancelled') {
    throw new Error('You do not have an active RSVP.');
  }
  const cancelled: RsvpRow = { ...current, status: 'cancelled', waitlistPosition: null, token: null, updatedAt: now };
  let next = replaceRow(rows, cancelled);
  let promoted: RsvpRow | null = null;
  if (current.status === 'going') {
    const waiting = next
      .filter((row) => row.eventId === eventId && row.status === 'waitlist')
      .sort(
        (a, b) =>
          Number(Boolean(b.priority)) - Number(Boolean(a.priority)) ||
          (a.waitlistPosition ?? 0) - (b.waitlistPosition ?? 0),
      );
    const first = waiting[0];
    if (first) {
      promoted = {
        ...first,
        status: 'going',
        waitlistPosition: null,
        token: `mova1.${eventId}.${first.userId}.${nonce}`,
        updatedAt: now,
      };
      next = replaceRow(next, promoted);
    }
  }
  return { rows: next, row: cancelled, promoted };
}
