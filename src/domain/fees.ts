/**
 * The only place booking fees and MOVA Plus pricing are set.
 * `percent` (default) takes 7% of the organizer price, rounded to the nearest peso.
 * Switch `feeMode` to `flat` to charge a single ₱15 booking fee instead (inside ₱10–20).
 */
export const moneyConfig = {
  feeMode: 'percent' as 'percent' | 'flat',
  feePercent: 0.07,
  flatFeePhp: 15,
  plusMonthlyPhp: 99,
  earlyAccessMinutes: 120,
  partnerCode: 'MOVAPLUS10',
  /** MOVA's share of a downpayment that secures a spot on an invite post. Taken out of the downpayment, not added on top. */
  downpaymentCommission: 0.1,
};

export interface Quote {
  subtotal: number;
  fee: number;
  total: number;
  mode: 'percent' | 'flat';
}

export function bookingQuote(subtotalPhp: number, config = moneyConfig): Quote {
  const subtotal = Math.max(0, Math.round(subtotalPhp));
  if (subtotal === 0) return { subtotal: 0, fee: 0, total: 0, mode: config.feeMode };
  const fee =
    config.feeMode === 'flat' ? config.flatFeePhp : Math.round(subtotal * config.feePercent);
  return { subtotal, fee, total: subtotal + fee, mode: config.feeMode };
}

export function organizerPayout(quote: Quote): number {
  return quote.subtotal;
}

export interface DownpaymentSplit {
  /** What the player pays to secure a spot. */
  downpayment: number;
  /** MOVA's commission, taken out of the downpayment. */
  commission: number;
  /** What the organizer receives for that spot. */
  organizerGets: number;
}

/** A downpayment of ₱200 at 10% gives MOVA ₱20 and the organizer ₱180. The player pays ₱200, nothing on top. */
export function downpaymentSplit(downpaymentPhp: number, config = moneyConfig): DownpaymentSplit {
  const downpayment = Math.max(0, Math.round(downpaymentPhp));
  const commission = Math.round(downpayment * config.downpaymentCommission);
  return { downpayment, commission, organizerGets: downpayment - commission };
}
