export type SkillLevel = 'all' | 'beginner' | 'intermediate' | 'competitive';

export interface Place {
  lat: number;
  lng: number;
}

export function formatPrice(php: number | null | undefined): string {
  if (php == null || php <= 0) return 'Free';
  return `₱${Math.round(php).toLocaleString('en-PH')}`;
}

export function spotsLeft(capacity: number, going: number): number {
  return Math.max(capacity - going, 0);
}

/** Kilometers between two places a person typed in. Missing coordinates stay blank. */
export function distanceKm(from: Place | null | undefined, to: Place | null | undefined): number | null {
  if (!from || !to) return null;
  if (![from.lat, from.lng, to.lat, to.lng].every((value) => Number.isFinite(value))) return null;
  const radius = 6371;
  const dLat = ((to.lat - from.lat) * Math.PI) / 180;
  const dLng = ((to.lng - from.lng) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((from.lat * Math.PI) / 180) * Math.cos((to.lat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return Math.round(radius * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 10) / 10;
}

export function formatDistance(km: number | null): string | null {
  if (km == null) return null;
  if (km < 0.05) return 'at the pin';
  if (km < 1) return `${Math.round(km * 1000)} m away`;
  return `${km.toFixed(1)} km away`;
}

export interface DateChip {
  key: string;
  label: string;
}

export function dateStrip(now: Date, days = 7, timeZone = 'Asia/Manila'): DateChip[] {
  const chips: DateChip[] = [];
  for (let offset = 0; offset < days; offset += 1) {
    const instant = new Date(now.getTime() + offset * 24 * 60 * 60 * 1000);
    const key = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(instant);
    const weekday = new Intl.DateTimeFormat('en-US', { timeZone, weekday: 'short' }).format(instant);
    const day = new Intl.DateTimeFormat('en-US', { timeZone, day: 'numeric' }).format(instant);
    chips.push({ key, label: `${weekday} ${day}` });
  }
  return chips;
}

export function dayKey(iso: string, timeZone = 'Asia/Manila'): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(iso));
}

export function canEditEventCover(input: { viewerId: string | null; hostId: string; steward: boolean; communityRole: string | null }): boolean {
  if (!input.viewerId) return false;
  if (input.steward || input.viewerId === input.hostId) return true;
  return input.communityRole === 'owner' || input.communityRole === 'moderator';
}

export function canEditCommunityBanner(role: string | null, steward: boolean): boolean {
  return steward || role === 'owner' || role === 'moderator';
}

export interface WeekMark {
  dayKey: string;
  userId: string;
  eventId: string;
}

export interface ActivityMark {
  userId: string;
  createdAt: string;
  distanceKm: number | null;
}

export function weeklyStats(input: {
  userId: string;
  now: Date;
  clubCount: number;
  attendance: WeekMark[];
  activities: ActivityMark[];
  timeZone?: string;
}): { clubs: number; sessions: number; activeDays: number; distanceKm: number } {
  const zone = input.timeZone ?? 'Asia/Manila';
  const today = dayKey(input.now.toISOString(), zone);
  const start = new Date(input.now.getTime() - 6 * 24 * 60 * 60 * 1000);
  const windowKeys = new Set(dateStrip(start, 7, zone).map((chip) => chip.key));
  windowKeys.add(today);
  const mine = input.attendance.filter((mark) => mark.userId === input.userId && windowKeys.has(mark.dayKey));
  const days = new Set(mine.map((mark) => mark.dayKey));
  const distance = input.activities
    .filter((item) => item.userId === input.userId && windowKeys.has(dayKey(item.createdAt, zone)))
    .reduce((sum, item) => sum + (item.distanceKm ?? 0), 0);
  return {
    clubs: input.clubCount,
    sessions: new Set(mine.map((mark) => mark.eventId)).size,
    activeDays: days.size,
    distanceKm: Math.round(distance * 10) / 10,
  };
}
