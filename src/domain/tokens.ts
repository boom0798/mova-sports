export interface AttendanceToken {
  eventId: string;
  userId: string;
  nonce: string;
}

export function makeAttendanceToken(eventId: string, userId: string, nonce: string): string {
  return `mova1.${eventId}.${userId}.${nonce}`;
}

export function parseAttendanceToken(token: string): AttendanceToken | null {
  const match = token.trim().match(/^mova1\.([^.]+)\.([^.]+)\.([^.]+)$/);
  if (!match) return null;
  return { eventId: match[1]!, userId: match[2]!, nonce: match[3]! };
}

export interface CheckInInput {
  token: string;
  storedToken: string | null;
  status: 'going' | 'waitlist' | 'cancelled' | null;
  alreadyCheckedIn: boolean;
  actorCanManage: boolean;
}

export type CheckInResult =
  | { ok: true; already: boolean }
  | { ok: false; error: string };

export function evaluateCheckIn(input: CheckInInput): CheckInResult {
  if (!input.actorCanManage) return { ok: false, error: 'Only the host or a community moderator can check people in.' };
  const parsed = parseAttendanceToken(input.token);
  if (!parsed) return { ok: false, error: 'That code is not an MOVA attendance code.' };
  if (!input.storedToken || input.storedToken !== input.token.trim()) {
    return { ok: false, error: 'This code does not match a current RSVP.' };
  }
  if (input.status !== 'going') return { ok: false, error: 'Only players marked going can be checked in.' };
  if (input.alreadyCheckedIn) return { ok: true, already: true };
  return { ok: true, already: false };
}
