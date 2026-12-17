import { SPORT_LABEL } from './sports';
import type { SkillLevel, Sport } from './types';

export type PlayerLevel = Exclude<SkillLevel, 'all'>;
export type Skills = Partial<Record<Sport, PlayerLevel>>;

export const PLAYER_LEVELS: PlayerLevel[] = ['beginner', 'intermediate', 'competitive'];

export const LEVEL_LABEL: Record<PlayerLevel, string> = {
  beginner: 'Beginner',
  intermediate: 'Intermediate',
  competitive: 'Competitive',
};

export const LEVEL_HINT: Record<PlayerLevel, string> = {
  beginner: 'New, or getting back into it',
  intermediate: 'Play often and know the rules',
  competitive: 'Play hard and keep score',
};

const RANK: Record<PlayerLevel, number> = { beginner: 0, intermediate: 1, competitive: 2 };

/** Keeps only known sports with known levels, so bad data from anywhere never reaches the screen. */
export function cleanSkills(value: unknown): Skills {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  const out: Skills = {};
  for (const [sport, level] of Object.entries(value as Record<string, unknown>)) {
    if (sport in SPORT_LABEL && typeof level === 'string' && (PLAYER_LEVELS as string[]).includes(level)) out[sport as Sport] = level as PlayerLevel;
  }
  return out;
}

export type Fit = 'match' | 'step-up' | 'relaxed' | 'big-jump';

/** How a session's level fits your own level for that sport. Null when there's nothing to compare. */
export function levelFit(eventLevel: SkillLevel, mine: PlayerLevel | undefined): Fit | null {
  if (!mine) return null;
  if (eventLevel === 'all') return 'match';
  const gap = RANK[eventLevel] - RANK[mine];
  if (gap === 0) return 'match';
  if (gap === 1) return 'step-up';
  if (gap >= 2) return 'big-jump';
  return 'relaxed';
}

export function fitLine(fit: Fit, eventLevel: SkillLevel, mine: PlayerLevel): string {
  const level = LEVEL_LABEL[mine].toLowerCase();
  if (fit === 'match') return eventLevel === 'all' ? `Open to all levels, including ${level}.` : `A good match for your ${level} level.`;
  if (fit === 'step-up') return `A step up from your ${level} level. Good for pushing yourself.`;
  if (fit === 'relaxed') return `More relaxed than your ${level} level. Good for an easy day.`;
  return `Well above your ${level} level. Check with the host before you join.`;
}

/** Sessions that suit you: a match or one step up. */
export function fitsMe(eventLevel: SkillLevel, mine: PlayerLevel | undefined): boolean {
  const fit = levelFit(eventLevel, mine);
  return fit === 'match' || fit === 'step-up';
}
