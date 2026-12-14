export type PricingType = 'free' | 'per_hour' | 'per_person' | 'entrance';

export const PRICING_OPTIONS: { value: PricingType; label: string }[] = [
  { value: 'free', label: 'Free' },
  { value: 'per_hour', label: 'Per hour' },
  { value: 'per_person', label: 'Per person' },
  { value: 'entrance', label: 'Entrance fee per person' },
];

export function priceLabel(amount: number | null | undefined, type: PricingType = 'free'): string {
  if (type === 'free' || amount == null || amount <= 0) return 'Free';
  const money = `₱${Math.round(amount).toLocaleString('en-PH')}`;
  if (type === 'per_hour') return `${money} / hour`;
  if (type === 'entrance') return `Entrance ${money} / person`;
  return `${money} / person`;
}

/** Hours or people. Free stays zero. */
export function pricedSubtotal(amount: number | null | undefined, type: PricingType, quantity: number): number {
  if (type === 'free' || amount == null || amount <= 0) return 0;
  const qty = Math.max(1, Math.round(quantity) || 1);
  return Math.round(amount) * qty;
}
