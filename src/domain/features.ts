/**
 * Paid features (MOVA Plus, checkout, race tickets, court booking and payments, the shop, paid sessions and
 * downpayments) stay hidden until a payment provider is connected and store billing is set up.
 * Build with EXPO_PUBLIC_PAID_FEATURES=on to show them, for example on a preview.
 */
export const PAID_FEATURES = process.env.EXPO_PUBLIC_PAID_FEATURES === 'on';
