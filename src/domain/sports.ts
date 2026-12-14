import type { City, Sport } from './types';

export const SPORT_LABEL: Record<Sport, string> = {
  pickleball: 'Pickleball',
  running: 'Running',
  hiking: 'Hiking',
  basketball: 'Basketball',
  zumba: 'Zumba',
  step_dance: 'Step Dance',
};

export const CITY_LABEL: Record<City, string> = {
  davao: 'Davao City',
  tagum: 'Tagum City',
};

export const REGION_LABEL = 'Davao Region';

/** Board title for one sport. This is attendance, never a skill rating. */
export function boardTitle(sport: Sport): string {
  return `${SPORT_LABEL[sport]} attendance`;
}

export const ATTENDANCE_DISCLAIMER =
  'Counts checked-in MOVA sessions for one sport in one city. This is not an official result, not a federation ranking, and not a skill rating.';

export const PICKLEBALL_NOTE =
  'Pickleball attendance is not DUPR and is not a skill rating. MOVA does not display DUPR.';

export const VERIFIED_RESULTS_NOTE =
  'Verified match results are not available. MOVA will not invent them.';

export function assertSportSeparated(sport: Sport): Sport {
  return sport;
}
