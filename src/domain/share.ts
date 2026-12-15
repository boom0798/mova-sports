import { SPORT_LABEL } from './sports';
import type { Post } from './types';

export interface ResultStats {
  /** The big number on the card, like "5.20". */
  headline: string;
  /** What the big number counts, like "KM" or "MIN". */
  unit: string;
  /** Up to three small stats under it. */
  stats: { label: string; value: string }[];
  sport: string;
}

/** "34 min" or "2h 30m". */
export function formatDuration(minutes: number): string {
  if (minutes < 60) return `${Math.round(minutes)} min`;
  const hours = Math.floor(minutes / 60);
  const rest = Math.round(minutes - hours * 60);
  return rest ? `${hours}h ${rest}m` : `${hours}h`;
}

/** Minutes per km as "6:32 /km", or null when either number is missing or silly. */
export function pace(distanceKm: number | null, durationMinutes: number | null): string | null {
  if (!distanceKm || !durationMinutes || distanceKm <= 0 || durationMinutes <= 0) return null;
  const perKm = durationMinutes / distanceKm;
  if (perKm > 60) return null;
  let whole = Math.floor(perKm);
  let seconds = Math.round((perKm - whole) * 60);
  if (seconds === 60) {
    whole += 1;
    seconds = 0;
  }
  return `${whole}:${String(seconds).padStart(2, '0')} /km`;
}

/** Whether a post has anything worth putting on a result card. */
export function canShareResult(post: Pick<Post, 'kind' | 'distanceKm' | 'durationMinutes'>): boolean {
  return post.kind === 'activity' && Boolean(post.distanceKm || post.durationMinutes);
}

export function resultStats(post: Pick<Post, 'sport' | 'distanceKm' | 'durationMinutes'>): ResultStats {
  const sport = SPORT_LABEL[post.sport];
  const stats: ResultStats['stats'] = [];
  const paceText = pace(post.distanceKm, post.durationMinutes);
  if (post.distanceKm) {
    if (post.durationMinutes) stats.push({ label: 'Time', value: formatDuration(post.durationMinutes) });
    if (paceText) stats.push({ label: 'Pace', value: paceText });
    stats.push({ label: 'Sport', value: sport });
    return { headline: post.distanceKm.toFixed(2), unit: 'KM', stats, sport };
  }
  stats.push({ label: 'Sport', value: sport });
  return { headline: String(Math.round(post.durationMinutes ?? 0)), unit: 'MIN', stats, sport };
}

/** The words that go with a shared card. Self-logged, so it never claims to be a timed result. */
export function shareMessage(post: Pick<Post, 'sport' | 'distanceKm' | 'durationMinutes'>, link: string | null): string {
  const result = resultStats(post);
  const what = result.unit === 'KM' ? `${result.headline} km of ${result.sport.toLowerCase()}` : `${result.headline} min of ${result.sport.toLowerCase()}`;
  const extra = result.stats.filter((stat) => stat.label !== 'Sport').map((stat) => stat.value).join(' · ');
  return [`I logged ${what} on MOVA${extra ? ` (${extra})` : ''}.`, link ? `Move with me: ${link}` : null].filter(Boolean).join(' ');
}
