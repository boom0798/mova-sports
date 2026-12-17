import { spotSettingsProblem } from './invites';

function mulberry(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = Math.imul(state ^ (state >>> 15), 1 | state);
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

/** Same seed, same order. A new seed reshuffles. The input is not changed. */
export function shuffleSeeded<T>(items: readonly T[], seed: number): T[] {
  const next = [...items];
  const random = mulberry(seed);
  for (let index = next.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(random() * (index + 1));
    const held = next[index] as T;
    next[index] = next[swap] as T;
    next[swap] = held;
  }
  return next;
}

/** The home feed: every post in the city, in a random order, whatever the sport. */
export function cityFeed<T extends { city: string }>(posts: readonly T[], city: string, seed: number): T[] {
  return shuffleSeeded(
    posts.filter((post) => post.city === city),
    seed,
  );
}

export function inviteProblem(
  input: { inviteAt?: string | null; invitePlace?: string | null; spotLimit?: number | null; downpaymentPhp?: number | null },
  now: Date,
): string | null {
  if (!input.inviteAt || Number.isNaN(Date.parse(input.inviteAt))) return 'Pick when people should meet you.';
  if (new Date(input.inviteAt).getTime() < now.getTime()) return 'Pick a time that has not passed yet.';
  if (!input.invitePlace || input.invitePlace.trim().length < 2) return 'Say where to meet.';
  return spotSettingsProblem(input);
}
