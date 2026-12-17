export type KudosKind = 'on_time' | 'good_sport' | 'team_player';

export const KUDOS: { kind: KudosKind; label: string; icon: 'time' | 'hand-left' | 'people' }[] = [
  { kind: 'on_time', label: 'On time', icon: 'time' },
  { kind: 'good_sport', label: 'Good sport', icon: 'hand-left' },
  { kind: 'team_player', label: 'Team player', icon: 'people' },
];

export const KUDOS_KINDS = KUDOS.map((item) => item.kind);

/** Kudos stay open for two weeks after a session starts, so they reflect a game people remember. */
export const KUDOS_WINDOW_DAYS = 14;

export interface KudosSummary {
  total: number;
  byKind: Record<KudosKind, number>;
  /** How many different players gave kudos. */
  givers: number;
}

export interface KudosPerson {
  userId: string;
  displayName: string;
  username: string;
  avatarColor: string;
  given: KudosKind[];
}

export interface KudosRoster {
  canGive: boolean;
  /** Why you can't give kudos here, in words for the screen. Null when you can. */
  reason: string | null;
  people: KudosPerson[];
}

export function emptySummary(): KudosSummary {
  return { total: 0, byKind: { on_time: 0, good_sport: 0, team_player: 0 }, givers: 0 };
}

export function isKudosKind(value: unknown): value is KudosKind {
  return typeof value === 'string' && (KUDOS_KINDS as string[]).includes(value);
}

/** Whether someone can give kudos for a session, and if not, why. */
export function kudosProblem(input: { startsAt: string; now: Date; wasThere: boolean }): string | null {
  const start = new Date(input.startsAt).getTime();
  if (start > input.now.getTime()) return 'Kudos open once the session starts.';
  if (input.now.getTime() - start > KUDOS_WINDOW_DAYS * 24 * 60 * 60 * 1000) return 'Kudos close two weeks after a session.';
  if (!input.wasThere) return 'Only players who were there can give kudos.';
  return null;
}

/** Counts rows into a summary. */
export function summarize(rows: { giverId: string; kind: KudosKind }[]): KudosSummary {
  const summary = emptySummary();
  for (const row of rows) {
    summary.byKind[row.kind] += 1;
    summary.total += 1;
  }
  summary.givers = new Set(rows.map((row) => row.giverId)).size;
  return summary;
}

/** One plain line for a profile, like "9 players said they showed up on time". */
export function reliabilityLine(summary: KudosSummary): string {
  if (summary.total === 0) return 'No kudos yet. They come from players after a session.';
  const onTime = summary.byKind.on_time;
  if (onTime === 0) return `${summary.total} kudos from ${summary.givers} ${summary.givers === 1 ? 'player' : 'players'}.`;
  return `${onTime} ${onTime === 1 ? 'player said they were' : 'players said they were'} on time.`;
}

const REASONS: Record<string, string> = {
  signed_out: 'Sign in to give kudos.',
  missing: 'That session is gone.',
  not_started: 'Kudos open once the session starts.',
  closed: 'Kudos close two weeks after a session.',
  not_there: 'Only players who were there can give kudos.',
};

/** Turns a reason code from the server into words for the screen. */
export function kudosReasonText(code: string | null): string | null {
  if (!code) return null;
  return REASONS[code] ?? 'Kudos are closed for this session.';
}
