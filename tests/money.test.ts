import { describe, expect, it } from 'vitest';
import { bookingQuote, moneyConfig, organizerPayout } from '../src/domain/fees';
import { priceLabel, pricedSubtotal } from '../src/domain/pricing';
import { applyProviderEvent, plusPerks, reserveTier, type LedgerPayment } from '../src/domain/payments';
import { applyRsvp, cancelRsvp, type RsvpRow } from '../src/domain/rsvp';

describe('booking fees', () => {
  it('adds 7 percent by default and a flat fee when configured', () => {
    const percent = bookingQuote(1000);
    expect(percent).toMatchObject({ subtotal: 1000, fee: 70, total: 1070, mode: 'percent' });
    expect(moneyConfig.feePercent).toBe(0.07);
    expect(moneyConfig.flatFeePhp).toBeGreaterThanOrEqual(10);
    expect(moneyConfig.flatFeePhp).toBeLessThanOrEqual(20);
    const flat = bookingQuote(200, { ...moneyConfig, feeMode: 'flat' });
    expect(flat.fee).toBe(15);
    expect(flat.total).toBe(215);
    expect(bookingQuote(0).total).toBe(0);
    expect(organizerPayout(percent)).toBe(1000);
  });
});

describe('pricing type', () => {
  it('labels hike entrance fees and multiplies hours or people', () => {
    expect(priceLabel(0, 'free')).toBe('Free');
    expect(priceLabel(150, 'entrance')).toBe('Entrance ₱150 / person');
    expect(priceLabel(400, 'per_hour')).toBe('₱400 / hour');
    expect(pricedSubtotal(150, 'entrance', 3)).toBe(450);
    expect(pricedSubtotal(400, 'per_hour', 2)).toBe(800);
    expect(pricedSubtotal(150, 'free', 4)).toBe(0);
    expect(bookingQuote(pricedSubtotal(150, 'entrance', 2)).subtotal).toBe(300);
  });
});

describe('tickets', () => {
  it('stops a tier at its capacity', () => {
    expect(reserveTier(1, 2, 1)).toEqual({ ok: true, sold: 2 });
    expect(reserveTier(2, 2, 1).ok).toBe(false);
    expect(reserveTier(0, 3, 0).ok).toBe(false);
  });
});

describe('MOVA Plus', () => {
  it('gates perks and never sells a verified ranking', () => {
    expect(plusPerks(false)).toEqual({
      earlyAccess: false,
      extraStats: false,
      partnerCodes: false,
      verifiedRankings: false,
    });
    expect(plusPerks(true).verifiedRankings).toBe(false);
    expect(plusPerks(true).partnerCodes).toBe(true);
    expect(moneyConfig.plusMonthlyPhp).toBe(99);
  });

  it('promotes a Plus member ahead of an earlier free waitlist spot', () => {
    const event = { id: 'evt', capacity: 1 };
    let rows: RsvpRow[] = [];
    rows = applyRsvp(rows, event, 'host', 't', 'n1').rows;
    rows = applyRsvp(rows, event, 'free', 't', 'n2').rows;
    rows = applyRsvp(rows, event, 'plus', 't', 'n3').rows;
    rows = rows.map((row) => (row.userId === 'plus' ? { ...row, priority: true } : row));
    const cancelled = cancelRsvp(rows, 'evt', 'host', 't', 'n4');
    expect(cancelled.promoted?.userId).toBe('plus');
  });
});

describe('payment webhook', () => {
  it('confirms a payment once when the same event is delivered twice', () => {
    const pending: LedgerPayment[] = [{ id: 'pay-1', status: 'pending', providerEventIds: [] }];
    const first = applyProviderEvent(pending, { providerEventId: 'evt_1', paymentId: 'pay-1', status: 'paid' });
    expect(first.applied).toBe(true);
    expect(first.duplicate).toBe(false);
    const second = applyProviderEvent(first.payments, { providerEventId: 'evt_1', paymentId: 'pay-1', status: 'paid' });
    expect(second.duplicate).toBe(true);
    expect(second.applied).toBe(false);
    expect(second.payments.filter((payment) => payment.status === 'paid')).toHaveLength(1);
    const otherId = applyProviderEvent(first.payments, { providerEventId: 'evt_2', paymentId: 'pay-1', status: 'paid' });
    expect(otherId.duplicate).toBe(true);
    expect(otherId.applied).toBe(false);
  });
});
