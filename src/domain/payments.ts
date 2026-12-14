export type PayChannel = 'gcash' | 'maya';
export type PayStatus = 'pending' | 'paid' | 'refunded';

export interface LedgerPayment {
  id: string;
  status: PayStatus;
  providerEventIds: string[];
}

export interface ProviderEvent {
  providerEventId: string;
  paymentId: string;
  status: 'paid' | 'refunded';
}

/**
 * A repeated provider event does not confirm or refund twice.
 * A second event id for an already settled payment is also a no-op.
 */
export function applyProviderEvent(
  payments: LedgerPayment[],
  event: ProviderEvent,
): { payments: LedgerPayment[]; duplicate: boolean; applied: boolean } {
  const current = payments.find((payment) => payment.id === event.paymentId);
  if (!current) {
    return { payments, duplicate: false, applied: false };
  }
  if (current.providerEventIds.includes(event.providerEventId) || current.status === event.status) {
    return { payments, duplicate: true, applied: false };
  }
  if (current.status === 'refunded') {
    return { payments, duplicate: true, applied: false };
  }
  const next = payments.map((payment) =>
    payment.id === event.paymentId
      ? { ...payment, status: event.status, providerEventIds: [...payment.providerEventIds, event.providerEventId] }
      : payment,
  );
  return { payments: next, duplicate: false, applied: true };
}

export function reserveTier(sold: number, capacity: number, quantity: number): { ok: true; sold: number } | { ok: false; error: string } {
  if (!Number.isInteger(quantity) || quantity < 1) return { ok: false, error: 'Choose at least one ticket.' };
  if (sold + quantity > capacity) return { ok: false, error: 'That tier is full.' };
  return { ok: true, sold: sold + quantity };
}

export function plusPerks(active: boolean): {
  earlyAccess: boolean;
  extraStats: boolean;
  partnerCodes: boolean;
  verifiedRankings: false;
} {
  return {
    earlyAccess: active,
    extraStats: active,
    partnerCodes: active,
    verifiedRankings: false,
  };
}
