import type { Sport } from './types';

/** Smallest and largest spot limit and downpayment an organizer can set on an invite post. */
export const SPOT_LIMIT = { min: 2, max: 200 } as const;
export const DOWNPAYMENT_PHP = { min: 20, max: 5000 } as const;

/** What the meeting place is called for each sport, so the card can say "Pick-up point" for a hike or "Start zone" for a run. */
export function meetLabel(sport: Sport): string {
  switch (sport) {
    case 'hiking':
      return 'Pick-up point';
    case 'running':
      return 'Start zone';
    case 'pickleball':
    case 'basketball':
      return 'Court';
    default:
      return 'Venue';
  }
}

/** A second place worth showing for sports that go somewhere: the trail for a hike, the route for a run. */
export function destinationLabel(sport: Sport): string | null {
  if (sport === 'hiking') return 'Trail';
  if (sport === 'running') return 'Route';
  return null;
}

export interface Spots {
  joined: number;
  limit: number | null;
  left: number | null;
  full: boolean;
  /** "15/20 joined" with a limit, or "3 joining" without one. */
  label: string;
}

export function spots(joinCount: number, spotLimit: number | null): Spots {
  const joined = Math.max(0, joinCount);
  if (!spotLimit) return { joined, limit: null, left: null, full: false, label: joined === 0 ? 'Be the first to join' : `${joined} joining` };
  const left = Math.max(spotLimit - joined, 0);
  return { joined, limit: spotLimit, left, full: left === 0, label: `${Math.min(joined, spotLimit)}/${spotLimit} joined` };
}

export function spotSettingsProblem(input: { spotLimit?: number | null; downpaymentPhp?: number | null }): string | null {
  const { spotLimit, downpaymentPhp } = input;
  if (spotLimit != null && (!Number.isInteger(spotLimit) || spotLimit < SPOT_LIMIT.min || spotLimit > SPOT_LIMIT.max)) {
    return `Spot limit is a whole number from ${SPOT_LIMIT.min} to ${SPOT_LIMIT.max}.`;
  }
  if (downpaymentPhp != null) {
    if (!Number.isInteger(downpaymentPhp) || downpaymentPhp < DOWNPAYMENT_PHP.min || downpaymentPhp > DOWNPAYMENT_PHP.max) {
      return `A downpayment is a whole peso amount from ₱${DOWNPAYMENT_PHP.min} to ₱${DOWNPAYMENT_PHP.max.toLocaleString('en-PH')}.`;
    }
    if (spotLimit == null) return 'Set a spot limit so the downpayment has spots to secure.';
  }
  return null;
}

export function formatPhp(amount: number): string {
  return `₱${Math.round(amount).toLocaleString('en-PH')}`;
}
