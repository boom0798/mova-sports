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
