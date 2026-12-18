import { dayLabel, hourLabel } from './courts';
import type { CourtBooking } from './courts';
import type { EventItem, RsvpPerson } from './types';
import { dateParts } from './ticket';

export interface PassRow {
  label: string;
  value: string;
}

export interface Pass {
  id: string;
  kind: 'session' | 'court';
  /** Where tapping the pass goes. */
  href: string;
  title: string;
  sport: string;
  startsAt: string;
  rows: PassRow[];
  /** The QR value the host scans. Only sessions have one; courts show a reference instead. */
  qr: string | null;
  reference: string;
}

/** A short, readable reference like "MV-5K3F". */
export function passReference(id: string): string {
  let hash = 0;
  for (const char of id) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return `MV-${hash.toString(36).toUpperCase().padStart(4, '0').slice(-4)}`;
}

export function sessionPass(event: EventItem, sportLabel: string): Pass | null {
  if (event.myStatus !== 'going') return null;
  const when = dateParts(event.startsAt, event.timezone);
  return {
    id: `session-${event.id}`,
    kind: 'session',
    href: `/(main)/pass/${event.id}`,
    title: event.title,
    sport: sportLabel,
    startsAt: event.startsAt,
    rows: [
      { label: 'Date', value: `${when.weekday} ${when.day} ${when.month}` },
      { label: 'Time', value: when.time },
      { label: 'Place', value: event.locationName },
      { label: 'Host', value: event.host.displayName },
    ],
    qr: event.myToken,
    reference: passReference(event.id),
  };
}

export function courtPass(booking: CourtBooking, today: string): Pass | null {
  if (booking.status !== 'confirmed') return null;
  return {
    id: `court-${booking.id}`,
    kind: 'court',
    href: `/(main)/court/${booking.venueId}`,
    title: booking.venueName.replace('[DEMO] ', ''),
    sport: 'Court booking',
    startsAt: `${booking.day}T${String(booking.hour).padStart(2, '0')}:00:00+08:00`,
    rows: [
      { label: 'Date', value: dayLabel(booking.day, today) },
      { label: 'Time', value: `${hourLabel(booking.hour)} – ${hourLabel(booking.hour + booking.hours)}` },
      { label: 'Hours', value: String(booking.hours) },
      { label: 'Name', value: booking.userName },
    ],
    qr: null,
    reference: passReference(booking.id),
  };
}

/** Upcoming passes, soonest first. */
export function walletPasses(passes: (Pass | null)[]): Pass[] {
  return passes.filter((pass): pass is Pass => Boolean(pass)).sort((a, b) => a.startsAt.localeCompare(b.startsAt));
}

export function checkedIn(roster: RsvpPerson[] | null | undefined, userId: string | null | undefined): boolean {
  if (!roster || !userId) return false;
  return roster.some((person) => person.userId === userId && person.checkedIn);
}

/** True only on the change from not checked in to checked in, so the celebration plays once. */
export function justCheckedIn(before: boolean | null, now: boolean): boolean {
  return before === false && now;
}
