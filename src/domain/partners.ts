// Pure helpers for finding sports partners nearby.
//
// Privacy first: distance is measured between the centres of two coarse areas a player picked
// (never GPS, never a home address), then rounded. Other players see only the rounded label and the city.
// The radar puts people on rings by distance band, at an angle that comes from a hash of the two ids,
// so a dot's position never points to a real direction or place.
import { findArea, isAreaInCity } from './areas';
import { distanceKm } from './meetups';
import { fitsMe, type Skills } from './skill';
import { CITIES, SPORTS, type City, type PartnerFilter, type PartnerInviteState, type PartnerSettingsInput, type Sport } from './types';

export const PARTNER_NOTE_MAX = 140;
/** Distance filter choices, in km. The largest is also the furthest anyone is ever shown. */
export const DISTANCE_CHOICES = [5, 10, 25] as const;
export const PARTNER_MAX_KM = 25;
/** Outer edge of each radar ring, in rounded km. */
export const RADAR_BANDS = [2, 5, 10, 25] as const;
/** After someone declines your invite, you can invite them again after this many days. */
export const DECLINE_COOLDOWN_DAYS = 14;

/** Raw km between two area centres, or null when either code is unknown. */
export function areaDistanceKm(fromCode: string | null | undefined, toCode: string | null | undefined): number | null {
  const from = findArea(fromCode);
  const to = findArea(toCode);
  if (!from || !to) return null;
  return distanceKm(from, to);
}

/**
 * Rounds a distance so it never pins anyone down:
 * under 1 km becomes 0, up to 10 km rounds to the nearest km, beyond that to the nearest 5 km.
 * The SQL function nearby_partners uses the same rule.
 */
export function roundKm(km: number): number {
  if (!Number.isFinite(km) || km < 1) return 0;
  if (km <= 10) return Math.round(km);
  return Math.round(km / 5) * 5;
}

/** "Under 1 km", "About 3 km", "About 15 km". Takes a rounded value. */
export function distanceLabel(roundedKm: number): string {
  return roundedKm < 1 ? 'Under 1 km' : `About ${roundedKm} km`;
}

/** Rounded km between two areas, or null when either is missing. */
export function roundedAreaKm(fromCode: string | null | undefined, toCode: string | null | undefined): number | null {
  const km = areaDistanceKm(fromCode, toCode);
  return km == null ? null : roundKm(km);
}

/** Which radar ring a rounded distance falls on. 0 is the closest. */
export function distanceBand(roundedKm: number): number {
  const index = RADAR_BANDS.findIndex((edge) => roundedKm <= edge);
  return index === -1 ? RADAR_BANDS.length - 1 : index;
}

/** The rings to draw for a distance filter: every ring up to and including the one that holds maxKm. */
export function bandsFor(maxKm: number): number[] {
  return RADAR_BANDS.slice(0, distanceBand(maxKm) + 1).map((edge) => edge);
}

/** 32-bit FNV-1a. Small, stable and the same on every device. */
export function hash32(value: string): number {
  let hash = 0x811c9dc5;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash >>> 0;
}

/**
 * A stable angle (0 to 359 degrees) for one player on the viewer's radar.
 * It depends only on the two ids, so it never maps to a real direction, and each viewer sees a different layout.
 */
export function radarAngle(viewerId: string, otherId: string): number {
  return hash32(`${viewerId}>${otherId}`) % 360;
}

/** Where inside its ring a dot sits, from 0.25 to 0.75 of the way out, so dots in one ring do not stack. */
export function radarOffset(viewerId: string, otherId: string): number {
  return 0.25 + (hash32(`${otherId}<${viewerId}`) % 51) / 100;
}

/** Returns friendly error text, or null when the settings can be saved. */
export function partnerSettingsProblem(input: PartnerSettingsInput): string | null {
  if (!(CITIES as readonly string[]).includes(input.city)) return 'Pick Davao or Tagum.';
  if (input.note.trim().length > PARTNER_NOTE_MAX) return `Keep your note under ${PARTNER_NOTE_MAX} characters.`;
  if (input.sports.some((sport) => !(SPORTS as readonly string[]).includes(sport))) return 'Pick sports from the list.';
  if (input.area && !isAreaInCity(input.city, input.area)) return 'Pick an area in your city.';
  if (input.looking) {
    if (!input.area) return 'Pick your area so we can show rough distances.';
    if (input.sports.length === 0) return 'Pick at least one sport.';
  }
  return null;
}

/** Trims and checks settings. Duplicate sports are dropped. */
export function cleanPartnerSettings(input: PartnerSettingsInput): { ok: true; value: PartnerSettingsInput } | { ok: false; error: string } {
  const problem = partnerSettingsProblem(input);
  if (problem) return { ok: false, error: problem };
  return {
    ok: true,
    value: {
      looking: input.looking,
      city: input.city,
      area: input.area || null,
      sports: [...new Set(input.sports)],
      note: input.note.trim(),
    },
  };
}

/** Does this player suit my level? A match or one step up, for the chosen sport or any sport we share. */
export function partnerFitsMe(theirSkills: Skills, mySkills: Skills, theirSports: Sport[], sport: Sport | 'all'): boolean {
  const sports = sport === 'all' ? theirSports : [sport];
  return sports.some((item) => {
    const theirs = theirSkills[item];
    return Boolean(theirs) && fitsMe(theirs!, mySkills[item]);
  });
}

export interface FilterablePartner {
  km: number;
  sports: Sport[];
  skills: Skills;
}

/** Applies the sport, "Fits my level" and distance filters, and never shows anyone past PARTNER_MAX_KM. */
export function filterPartners<T extends FilterablePartner>(cards: T[], filter: PartnerFilter, mySkills: Skills): T[] {
  const maxKm = Math.min(filter.maxKm, PARTNER_MAX_KM);
  return cards.filter((card) => {
    if (card.km > maxKm) return false;
    if (filter.sport !== 'all' && !card.sports.includes(filter.sport)) return false;
    if (filter.fitsMyLevel && !partnerFitsMe(card.skills, mySkills, card.sports, filter.sport)) return false;
    return true;
  });
}

/** Closest first, then by name, so the list does not jump around. */
export function sortPartners<T extends { km: number; displayName: string }>(cards: T[]): T[] {
  return [...cards].sort((a, b) => a.km - b.km || a.displayName.localeCompare(b.displayName));
}

// Invites ---------------------------------------------------------------------

export type InviteStatus = 'pending' | 'accepted' | 'declined';

/** One row per pair of players. A new invite after a decline reuses the row. */
export interface InviteRow {
  fromId: string;
  toId: string;
  status: InviteStatus;
  createdAt: string;
  respondedAt: string | null;
}

/** The same key for a pair whichever way round: the two ids sorted and joined with ':' (as chat_threads.direct_key). */
export function pairKey(a: string, b: string): string {
  return a < b ? `${a}:${b}` : `${b}:${a}`;
}

export function isPair(row: Pick<InviteRow, 'fromId' | 'toId'>, a: string, b: string): boolean {
  return (row.fromId === a && row.toId === b) || (row.fromId === b && row.toId === a);
}

/** When the person who was declined may invite again. */
export function cooldownEndsAt(row: InviteRow): Date | null {
  if (row.status !== 'declined') return null;
  const from = new Date(row.respondedAt ?? row.createdAt).getTime();
  return new Date(from + DECLINE_COOLDOWN_DAYS * 24 * 60 * 60 * 1000);
}

/**
 * The invite state as one player sees it:
 * none, sent (I invited, waiting), received (they invited me), matched (both agreed),
 * or declined (they said no to my invite; I can try again after the cool-down).
 * If I declined their invite, I see none and may invite them myself.
 */
export function inviteState(row: InviteRow | null | undefined, viewerId: string, now: Date = new Date()): PartnerInviteState {
  if (!row) return 'none';
  if (row.status === 'accepted') return 'matched';
  if (row.status === 'pending') return row.fromId === viewerId ? 'sent' : 'received';
  if (row.fromId === viewerId) {
    const ends = cooldownEndsAt(row);
    return ends && now < ends ? 'declined' : 'none';
  }
  return 'none';
}

export interface InviteCheck {
  viewerId: string | null;
  targetId: string;
  viewerLooking: boolean;
  targetLooking: boolean;
  /** Deleted, private or otherwise not shown to others. */
  targetHidden: boolean;
  blocked: boolean;
  row: InviteRow | null | undefined;
  now?: Date;
}

/** Null when the viewer may invite the target, otherwise a plain reason. */
export function invitePartnerProblem(input: InviteCheck): string | null {
  if (!input.viewerId) return 'Sign in to find partners.';
  if (input.viewerId === input.targetId) return 'You cannot invite yourself.';
  if (input.blocked || input.targetHidden) return 'That player is not available.';
  if (!input.viewerLooking) return 'Turn on Looking for partners first.';
  if (!input.targetLooking) return 'That player is not looking for partners right now.';
  const state = inviteState(input.row, input.viewerId, input.now);
  if (state === 'sent') return 'You already invited this player.';
  if (state === 'received') return 'They already invited you. Accept their invite instead.';
  if (state === 'matched') return 'You are already partners.';
  if (state === 'declined') return 'They said not now. You can invite them again later.';
  return null;
}

/** Null when the viewer may accept or decline, otherwise a plain reason. */
export function respondProblem(input: { viewerId: string | null; row: InviteRow | null | undefined; blocked: boolean; senderAvailable: boolean }): string | null {
  if (!input.viewerId) return 'Sign in to find partners.';
  if (!input.row || input.row.status !== 'pending' || input.row.toId !== input.viewerId) return 'That invite is no longer open.';
  if (input.blocked || !input.senderAvailable) return 'That player is not available.';
  return null;
}

/** Null when the viewer may take back their invite. Only a pending invite I sent can be cancelled. */
export function cancelProblem(input: { viewerId: string | null; row: InviteRow | null | undefined }): string | null {
  if (!input.viewerId) return 'Sign in to find partners.';
  if (!input.row || input.row.status !== 'pending' || input.row.fromId !== input.viewerId) return 'There is no invite to cancel.';
  return null;
}

/** The main button on a partner card for each state. */
export const INVITE_ACTION: Record<PartnerInviteState, string> = {
  none: 'Invite',
  sent: 'Invite sent',
  received: 'Accept',
  matched: 'Message',
  declined: 'Not now',
};

export function cityShort(city: City): string {
  return city === 'davao' ? 'Davao' : 'Tagum';
}

// Area changes ---------------------------------------------------------------
// Someone who keeps moving their own area could compare distances and work out where another
// player is. So a player can pick a new area at most twice in any 7 days (the first pick and one
// fix, then one change a week). Turning Looking off or clearing the area is always allowed.

export const AREA_CHANGES_PER_WINDOW = 2;
export const AREA_CHANGE_WINDOW_DAYS = 7;

export interface AreaChange {
  area: string;
  changedAt: string;
}

/** Is moving to this area a new pick? Clearing it, or keeping the same one, is not. */
export function isAreaChange(lastArea: string | null | undefined, nextArea: string | null | undefined): boolean {
  return Boolean(nextArea) && nextArea !== (lastArea ?? null);
}

/** When the player can next pick a new area, or null if they can now. */
export function areaLockedUntil(changes: Pick<AreaChange, 'changedAt'>[], now: Date): Date | null {
  const windowMs = AREA_CHANGE_WINDOW_DAYS * 24 * 60 * 60 * 1000;
  const recent = changes
    .map((change) => Date.parse(change.changedAt))
    .filter((time) => Number.isFinite(time) && now.getTime() - time < windowMs)
    .sort((a, b) => b - a);
  if (recent.length < AREA_CHANGES_PER_WINDOW) return null;
  // The oldest pick that still counts drops out of the window first.
  return new Date((recent[AREA_CHANGES_PER_WINDOW - 1] ?? now.getTime()) + windowMs);
}

/** The line a player sees when they try a new area too soon. */
export function areaLockedMessage(until: Date, timeZone = 'Asia/Manila'): string {
  const day = new Intl.DateTimeFormat('en-US', { weekday: 'short', day: 'numeric', month: 'short', timeZone }).format(until);
  return `You can pick a new area twice a week. You can change it again on ${day}.`;
}
