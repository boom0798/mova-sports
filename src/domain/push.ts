export type DeliveryState = 'absent' | 'pending' | 'sent' | 'failed';

export type PushDecision =
  | { action: 'send'; to: string }
  | { action: 'skip'; reason: 'opted_out' | 'no_token' | 'duplicate' | 'inflight' | 'empty' };

export interface PushPlanInput {
  optIn: boolean;
  token: string | null;
  delivery: DeliveryState;
  title: string;
  replay: boolean;
}

/**
 * Decides whether a trusted server function may call Expo push.
 * The same idempotency key never sends twice after a successful delivery.
 */
export function planPush(input: PushPlanInput): PushDecision {
  if (!input.title.trim()) return { action: 'skip', reason: 'empty' };
  if (!input.optIn) return { action: 'skip', reason: 'opted_out' };
  if (!input.token) return { action: 'skip', reason: 'no_token' };
  if (input.delivery === 'sent') return { action: 'skip', reason: 'duplicate' };
  if (input.delivery === 'pending') return { action: 'skip', reason: 'inflight' };
  if (input.delivery === 'failed' && !input.replay) return { action: 'skip', reason: 'duplicate' };
  return { action: 'send', to: input.token };
}

export function idempotencyKey(type: string, entityId: string, userId: string): string {
  return `${type}:${entityId}:${userId}`;
}
