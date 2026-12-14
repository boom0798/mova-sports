import { bookingQuote, moneyConfig } from '../domain/fees';
import { priceLabel, pricedSubtotal, type PricingType } from '../domain/pricing';
import { reserveTier } from '../domain/payments';
import { defaultShop, seedProducts, type ShopFront, type ShopProduct } from '../domain/shop';

export type { ShopProduct, ShopFront };

export interface DemoVenue {
  id: string;
  name: string;
  city: 'davao' | 'tagum';
  sports: string[];
  hours: string;
  pricePerHour: number;
  pricingType: 'free' | 'per_hour' | 'per_person' | 'entrance';
  coverUrl: string;
  featured: boolean;
  blurb: string;
  ownerId: string | null;
  address: string;
  openHour: number;
  closeHour: number;
  closedSlots: string[];
}

export interface DemoRace {
  id: string;
  title: string;
  city: 'davao' | 'tagum';
  kind: 'run' | 'tournament';
  whenLabel: string;
  coverUrl: string;
  blurb: string;
}

export interface DemoTier {
  id: string;
  raceId: string;
  name: string;
  pricePhp: number;
  capacity: number;
  sold: number;
  inclusions: string;
}

export interface DemoTicket {
  id: string;
  tierId: string;
  userId: string;
  shirtSize: string | null;
  token: string;
  checkedIn: boolean;
  paymentId: string;
}

export interface DemoPayment {
  id: string;
  userId: string;
  status: 'pending' | 'paid' | 'refunded';
  kind: 'session' | 'venue' | 'ticket' | 'plus' | 'merch';
  refId: string;
  subtotal: number;
  fee: number;
  total: number;
  channel: 'gcash' | 'maya' | null;
  providerEventIds: string[];
  detail: string;
  quantity: number;
  slot?: { day: string; hour: number } | null;
}

export interface DemoOrder {
  id: string;
  userId: string;
  status: 'Paid' | 'Packed' | 'Shipped' | 'Pickup';
  total: number;
  lines: { productId: string; name: string; color: string; size: string; qty: number; pricePhp: number }[];
  createdAt: string;
  paymentId: string;
}

export interface DemoCartLine {
  userId: string;
  productId: string;
  color: string;
  size: string;
  qty: number;
}

export interface DemoSubscription {
  userId: string;
  status: 'active' | 'cancelled';
  until: string;
  paymentId: string;
}

export interface DemoVenueBooking {
  id: string;
  venueId: string;
  userId: string;
  hours: number;
  startsAt: string;
  day: string;
  hour: number;
  paymentId: string;
  status: 'confirmed' | 'cancelled';
}

export const DEMO_COURT_OWNER = 'demo-rosa';

export const seedVenues: DemoVenue[] = [
  {
    id: 'ven-gym',
    name: '[DEMO] Tagum Open Gym',
    city: 'tagum',
    sports: ['basketball'],
    hours: '6:00 AM – 10:00 PM',
    pricePerHour: 500,
    pricingType: 'per_hour',
    coverUrl: 'sample:ball',
    featured: true,
    blurb: 'Sample gym. Not a real business.',
    ownerId: DEMO_COURT_OWNER,
    address: 'Sample address, Apokon Road, Tagum',
    openHour: 6,
    closeHour: 22,
    closedSlots: [],
  },
  {
    id: 'ven-yard',
    name: '[DEMO] Tagum Pickle Yard',
    city: 'tagum',
    sports: ['pickleball'],
    hours: '6:00 AM – 9:00 PM',
    pricePerHour: 350,
    pricingType: 'per_hour',
    coverUrl: 'sample:court',
    featured: true,
    blurb: 'Sample covered courts. Not a real business.',
    ownerId: DEMO_COURT_OWNER,
    address: 'Sample address, Magugpo East, Tagum',
    openHour: 6,
    closeHour: 21,
    closedSlots: [],
  },
  {
    id: 'ven-park',
    name: '[DEMO] People\'s Park Courts',
    city: 'davao',
    sports: ['pickleball'],
    hours: '6:00 AM – 10:00 PM',
    pricePerHour: 400,
    pricingType: 'per_hour',
    coverUrl: 'sample:court',
    featured: true,
    blurb: 'Sample listing. Not a real court operator.',
    ownerId: null,
    address: 'Sample address, Davao City',
    openHour: 6,
    closeHour: 22,
    closedSlots: [],
  },
  {
    id: 'ven-river',
    name: '[DEMO] Riverside Studio',
    city: 'davao',
    sports: ['zumba', 'step_dance'],
    hours: '4:00 PM – 8:00 PM',
    pricePerHour: 350,
    pricingType: 'per_hour',
    coverUrl: 'sample:dance',
    featured: false,
    blurb: 'Sample studio. Not a real business.',
    ownerId: null,
    address: 'Sample address, Davao City',
    openHour: 16,
    closeHour: 20,
    closedSlots: [],
  },
  {
    id: 'ven-trail',
    name: '[DEMO] Eden Trail Guides',
    city: 'davao',
    sports: ['hiking'],
    hours: '5:00 AM – 12:00 PM',
    pricePerHour: 50,
    pricingType: 'entrance',
    coverUrl: 'sample:hike',
    featured: false,
    blurb: 'Sample guide listing. Not a real outfitter.',
    ownerId: null,
    address: 'Sample address, Toril, Davao City',
    openHour: 5,
    closeHour: 12,
    closedSlots: [],
  },
];

export const seedRaces: DemoRace[] = [
  {
    id: 'race-river',
    title: '[DEMO] Davao River Fun Run',
    city: 'davao',
    kind: 'run',
    whenLabel: 'Sun, 6:00 AM PHT',
    coverUrl: 'sample:run',
    blurb: 'Sample race. Distances are ticket tiers, not verified results.',
  },
  {
    id: 'race-dink',
    title: '[DEMO] Sunrise Pickleball Social',
    city: 'davao',
    kind: 'tournament',
    whenLabel: 'Sat, 7:00 AM PHT',
    coverUrl: 'sample:court',
    blurb: 'Sample bracket. Not a sanctioned tournament and not DUPR.',
  },
];

export const seedTiers: DemoTier[] = [
  { id: 'tier-3k', raceId: 'race-river', name: '3K', pricePhp: 350, capacity: 40, sold: 12, inclusions: 'Bib' },
  { id: 'tier-5k', raceId: 'race-river', name: '5K', pricePhp: 450, capacity: 40, sold: 20, inclusions: 'Bib, shirt' },
  { id: 'tier-10k', raceId: 'race-river', name: '10K', pricePhp: 650, capacity: 30, sold: 8, inclusions: 'Bib, shirt, finisher medal' },
  { id: 'tier-21k', raceId: 'race-river', name: '21K', pricePhp: 900, capacity: 20, sold: 4, inclusions: 'Bib, shirt, finisher medal' },
  { id: 'tier-beg', raceId: 'race-dink', name: 'Beginner bracket', pricePhp: 500, capacity: 16, sold: 6, inclusions: 'Court time, shirt' },
  { id: 'tier-int', raceId: 'race-dink', name: 'Intermediate bracket', pricePhp: 700, capacity: 16, sold: 10, inclusions: 'Court time, shirt' },
];

export interface MoneyDb {
  nonce: number;
  venues: DemoVenue[];
  races: DemoRace[];
  tiers: DemoTier[];
  tickets: DemoTicket[];
  payments: DemoPayment[];
  orders: DemoOrder[];
  cart: DemoCartLine[];
  subscriptions: DemoSubscription[];
  productImages: Record<string, string>;
  shopProducts: ShopProduct[];
  shop: ShopFront;
  venueBookings: DemoVenueBooking[];
  events: { id: string; title: string; pricePhp?: number | null; pricingType?: PricingType; capacity: number }[];
  rsvps: { eventId: string; userId: string; status: string; priority?: boolean }[];
}

export function isPlus(db: MoneyDb, userId: string): boolean {
  const sub = db.subscriptions.find((item) => item.userId === userId && item.status === 'active');
  return Boolean(sub && new Date(sub.until).getTime() > Date.now());
}

export function emptyMoney(): Pick<
  MoneyDb,
  'venues' | 'races' | 'tiers' | 'tickets' | 'payments' | 'orders' | 'cart' | 'subscriptions' | 'productImages' | 'shopProducts' | 'shop' | 'venueBookings'
> {
  return {
    venues: seedVenues.map((venue) => ({ ...venue, sports: [...venue.sports], closedSlots: [] })),
    races: seedRaces,
    tiers: seedTiers.map((tier) => ({ ...tier })),
    tickets: [],
    payments: [],
    orders: [],
    cart: [],
    subscriptions: [],
    productImages: {},
    shopProducts: seedProducts(),
    shop: defaultShop(),
    venueBookings: [],
  };
}

export function quoteFor(db: MoneyDb, userId: string, input: { kind: DemoPayment['kind']; refId: string; quantity?: number }) {
  const quantity = Math.max(1, input.quantity ?? 1);
  let subtotal = 0;
  let label = 'MOVA checkout';
  if (input.kind === 'session') {
    const event = db.events.find((item) => item.id === input.refId);
    const type = event?.pricingType ?? 'free';
    subtotal = pricedSubtotal(event?.pricePhp, type, quantity);
    label = `${event?.title ?? 'Session'} · ${priceLabel(event?.pricePhp, type)}`;
  } else if (input.kind === 'venue') {
    const venue = db.venues.find((item) => item.id === input.refId);
    const type = venue?.pricingType ?? 'per_hour';
    subtotal = pricedSubtotal(venue?.pricePerHour, type, quantity);
    label = `${venue?.name ?? 'Venue'} · ${priceLabel(venue?.pricePerHour, type)}`;
  } else if (input.kind === 'ticket') {
    const tier = db.tiers.find((item) => item.id === input.refId);
    subtotal = (tier?.pricePhp ?? 0) * quantity;
    label = `${tier?.name ?? 'Ticket'} × ${quantity}`;
  } else if (input.kind === 'plus') {
    return { label: 'MOVA Plus', subtotal: moneyConfig.plusMonthlyPhp, fee: 0, total: moneyConfig.plusMonthlyPhp, simulated: true as const };
  } else {
    subtotal = db.cart
      .filter((line) => line.userId === userId)
      .reduce((sum, line) => sum + line.qty * (db.shopProducts.find((item) => item.id === line.productId)?.pricePhp ?? 0), 0);
    label = 'MOVA Shop';
    return { label, subtotal, fee: 0, total: subtotal, simulated: true as const };
  }
  const quote = bookingQuote(subtotal);
  return { label, ...quote, simulated: true as const };
}

export function openPayment(
  db: MoneyDb,
  userId: string,
  input: { kind: DemoPayment['kind']; refId: string; quantity?: number; slot?: { day: string; hour: number } | null },
): DemoPayment {
  const quote = quoteFor(db, userId, input);
  db.nonce += 1;
  const payment: DemoPayment = {
    id: `pay-${db.nonce}`,
    userId,
    status: 'pending',
    kind: input.kind,
    refId: input.refId,
    subtotal: quote.subtotal,
    fee: quote.fee,
    total: quote.total,
    channel: null,
    providerEventIds: [],
    detail: quote.label,
    quantity: input.quantity ?? 1,
    slot: input.slot ?? null,
  };
  db.payments.unshift(payment);
  return payment;
}

export function settleDemoPayment(
  db: MoneyDb,
  userId: string,
  paymentId: string,
  channel: 'gcash' | 'maya',
  fulfill: (payment: DemoPayment) => void,
): { payment: DemoPayment; duplicate: boolean } {
  const payment = db.payments.find((item) => item.id === paymentId && item.userId === userId);
  if (!payment) throw new Error('That checkout is gone.');
  const eventId = `demo:${payment.id}:${channel}`;
  if (payment.status === 'paid' || payment.providerEventIds.includes(eventId)) {
    return { payment, duplicate: true };
  }
  payment.providerEventIds.push(eventId);
  payment.status = 'paid';
  payment.channel = channel;
  fulfill(payment);
  return { payment, duplicate: false };
}

export function sellTicket(db: MoneyDb, userId: string, tierId: string, shirtSize: string | null, paymentId: string, quantity = 1): DemoTicket {
  const tier = db.tiers.find((item) => item.id === tierId);
  if (!tier) throw new Error('That ticket tier is gone.');
  const reserved = reserveTier(tier.sold, tier.capacity, quantity);
  if (!reserved.ok) throw new Error(reserved.error);
  tier.sold = reserved.sold;
  db.nonce += 1;
  const ticket: DemoTicket = {
    id: `tix-${db.nonce}`,
    tierId,
    userId,
    shirtSize,
    token: `mova1.ticket.${tier.raceId}.${userId}.n${db.nonce}`,
    checkedIn: false,
    paymentId,
  };
  db.tickets.unshift(ticket);
  return ticket;
}
