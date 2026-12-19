import { describe, expect, it } from 'vitest';
import { createDemoApi, type DemoStorage } from '../src/data/demoStore';
import { addDay, bookingProblem, courtProblem, courtToday, daySlots, hourLabel, hoursLabel, nextDays, slotKey, slotStart } from '../src/domain/courts';
import { clampZoom, cropRect, panBy, previewLayout } from '../src/domain/crop';
import { DEFAULT_POST_FRAMING, framingColumns, framingFromColumns, normalizeFraming } from '../src/domain/framing';
import { cityFeed, inviteProblem, shuffleSeeded } from '../src/domain/feed';
import { downpaymentSplit } from '../src/domain/fees';
import { groupNameIdeas, groupProblem, homeBaseLabel } from '../src/domain/groups';
import { destinationLabel, meetLabel, spots } from '../src/domain/invites';

function memory(): DemoStorage {
  const bag = new Map<string, string>();
  return {
    getItem: (key) => bag.get(key) ?? null,
    setItem: (key, value) => void bag.set(key, value),
    removeItem: (key) => void bag.delete(key),
  };
}

describe('home feed', () => {
  const posts = Array.from({ length: 12 }, (_, index) => ({
    id: `p${index}`,
    city: index % 3 === 0 ? 'davao' : 'tagum',
    sport: index % 2 === 0 ? 'running' : 'pickleball',
  }));

  it('keeps every post once and repeats the order for the same seed', () => {
    const once = shuffleSeeded(posts, 42);
    expect(shuffleSeeded(posts, 42)).toEqual(once);
    expect([...once].sort((a, b) => a.id.localeCompare(b.id))).toEqual([...posts].sort((a, b) => a.id.localeCompare(b.id)));
    expect(posts[0]?.id).toBe('p0');
    const orders = new Set([1, 2, 3, 4, 5, 6].map((seed) => shuffleSeeded(posts, seed).map((post) => post.id).join()));
    expect(orders.size).toBeGreaterThan(1);
  });

  it('shows the whole city whatever the sport', () => {
    const tagum = cityFeed(posts, 'tagum', 7);
    expect(tagum).toHaveLength(8);
    expect(tagum.every((post) => post.city === 'tagum')).toBe(true);
    expect(new Set(tagum.map((post) => post.sport)).size).toBe(2);
  });

  it('needs a future time and a place for an invite', () => {
    const now = new Date('2026-11-26T00:00:00.000Z');
    expect(inviteProblem({ inviteAt: null, invitePlace: 'Plaza' }, now)).toMatch(/when/i);
    expect(inviteProblem({ inviteAt: '2026-11-25T00:00:00.000Z', invitePlace: 'Plaza' }, now)).toMatch(/passed/i);
    expect(inviteProblem({ inviteAt: '2026-11-27T00:00:00.000Z', invitePlace: ' ' }, now)).toMatch(/where/i);
    expect(inviteProblem({ inviteAt: '2026-11-27T00:00:00.000Z', invitePlace: 'Plaza' }, now)).toBeNull();
  });
});

describe('photo crop', () => {
  const wide = { imageWidth: 2000, imageHeight: 1000, aspect: 1, zoom: 1, offsetX: 0, offsetY: 0 };

  it('centres the largest square by default and follows zoom and position', () => {
    expect(cropRect(wide)).toEqual({ x: 500, y: 0, width: 1000, height: 1000 });
    expect(cropRect({ ...wide, offsetX: -1 }).x).toBe(0);
    expect(cropRect({ ...wide, offsetX: 1 }).x).toBe(1000);
    expect(cropRect({ ...wide, zoom: 2, offsetX: 1, offsetY: 1 })).toEqual({ x: 1500, y: 500, width: 500, height: 500 });
    expect(cropRect({ ...wide, offsetX: 9 }).x).toBe(1000);
    expect(clampZoom(0.2)).toBe(1);
    expect(clampZoom(99)).toBe(4);
  });

  it('never leaves the photo', () => {
    for (const zoom of [1, 1.7, 4]) {
      for (const offset of [-1, -0.3, 0, 0.6, 1]) {
        const rect = cropRect({ imageWidth: 900, imageHeight: 1600, aspect: 2.5, zoom, offsetX: offset, offsetY: -offset });
        expect(rect.x).toBeGreaterThanOrEqual(0);
        expect(rect.y).toBeGreaterThanOrEqual(0);
        expect(rect.x + rect.width).toBeLessThanOrEqual(900.0001);
        expect(rect.y + rect.height).toBeLessThanOrEqual(1600.0001);
        expect(rect.width / rect.height).toBeCloseTo(2.5, 5);
      }
    }
  });

  it('draws the preview so the frame shows the crop, and dragging moves it', () => {
    const layout = previewLayout(wide, 300);
    expect(layout).toEqual({ width: 600, height: 300, left: -150, top: 0 });
    const dragged = panBy(wide, 150, 0, 300);
    expect(dragged.offsetX).toBe(-1);
    expect(dragged.offsetY).toBe(0);
    expect(panBy(wide, -9999, 0, 300).offsetX).toBe(1);
  });
});

describe('court hours', () => {
  const now = new Date('2026-11-26T02:30:00.000Z');
  const court = { openHour: 6, closeHour: 22, closedSlots: [slotKey('2026-11-27', 9)] };
  const bookings = [{ day: '2026-11-27', hour: 18, hours: 2, status: 'confirmed' as const }];

  it('works in Philippine time', () => {
    expect(courtToday(now)).toBe('2026-11-26');
    expect(courtToday(new Date('2026-11-26T17:00:00.000Z'))).toBe('2026-11-27');
    expect(addDay('2026-11-30', 1)).toBe('2026-12-01');
    expect(nextDays(now, 3).map((item) => item.value)).toEqual(['2026-11-26', '2026-11-27', '2026-11-28']);
    expect(nextDays(now, 2)[0]?.label).toMatch(/^Today/);
    expect(slotStart('2026-11-27', 6)).toBe('2026-11-26T22:00:00.000Z');
    expect(hourLabel(0)).toBe('12:00 AM');
    expect(hoursLabel(6, 22)).toBe('6:00 AM – 10:00 PM');
  });

  it('marks past, booked, and closed hours', () => {
    const today = daySlots(court, bookings, '2026-11-26', now);
    expect(today).toHaveLength(16);
    expect(today.find((slot) => slot.hour === 10)?.state).toBe('past');
    expect(today.find((slot) => slot.hour === 11)?.state).toBe('open');
    const tomorrow = daySlots(court, bookings, '2026-11-27', now);
    expect(tomorrow.find((slot) => slot.hour === 9)?.state).toBe('closed');
    expect(tomorrow.find((slot) => slot.hour === 18)?.state).toBe('booked');
    expect(tomorrow.find((slot) => slot.hour === 19)?.state).toBe('booked');
    expect(tomorrow.find((slot) => slot.hour === 20)?.state).toBe('open');
  });

  it('refuses overlaps, closed hours, and times outside opening', () => {
    expect(bookingProblem(court, bookings, { day: '2026-11-27', hour: 20, hours: 2 }, now)).toBeNull();
    expect(bookingProblem(court, bookings, { day: '2026-11-27', hour: 17, hours: 2 }, now)).toMatch(/already booked/);
    expect(bookingProblem(court, bookings, { day: '2026-11-27', hour: 8, hours: 2 }, now)).toMatch(/closed/);
    expect(bookingProblem(court, bookings, { day: '2026-11-27', hour: 21, hours: 2 }, now)).toMatch(/open 6:00 AM/);
    expect(bookingProblem(court, bookings, { day: '2026-11-26', hour: 9, hours: 1 }, now)).toMatch(/passed/);
    expect(bookingProblem(court, [{ ...bookings[0]!, status: 'cancelled' }], { day: '2026-11-27', hour: 18, hours: 1 }, now)).toBeNull();
    expect(bookingProblem(court, bookings, { day: 'soon', hour: 9, hours: 1 }, now)).toMatch(/day/);
  });

  it('checks a court listing before it is saved', () => {
    const base = { name: 'Yard', city: 'tagum' as const, sports: ['pickleball'], address: '', blurb: '', pricePerHour: 300, pricingType: 'per_hour' as const, openHour: 6, closeHour: 21 };
    expect(courtProblem(base)).toBeNull();
    expect(courtProblem({ ...base, name: 'A' })).toMatch(/name/);
    expect(courtProblem({ ...base, sports: [] })).toMatch(/sport/);
    expect(courtProblem({ ...base, closeHour: 6 })).toMatch(/Closing/);
    expect(courtProblem({ ...base, pricePerHour: 0 })).toMatch(/price/);
    expect(courtProblem({ ...base, pricePerHour: 0, pricingType: 'free' })).toBeNull();
  });
});

describe('demo: invites', () => {
  it('lets a player ask for company and others join, and tells the host', async () => {
    const api = createDemoApi(memory());
    await api.signInDemo('demo-paolo');
    await expect(api.createPost({ city: 'tagum', sport: 'running', body: 'Short run?', communityId: null, mediaUrl: null, kind: 'invite' })).rejects.toThrow(/when/i);
    const when = new Date(Date.now() + 36 * 60 * 60 * 1000).toISOString();
    const invite = await api.createPost({ city: 'tagum', sport: 'running', body: 'Short run around the plaza, easy pace.', communityId: null, mediaUrl: null, kind: 'invite', inviteAt: when, invitePlace: 'Plaza flagpole' });
    expect(invite).toMatchObject({ kind: 'invite', invitePlace: 'Plaza flagpole', joinCount: 0, joined: false });
    await expect(api.toggleJoinPost(invite.id)).rejects.toThrow(/your invite/);

    await api.signInDemo('demo-joy');
    expect(await api.toggleJoinPost(invite.id)).toBe(true);
    expect(await api.getPost(invite.id)).toMatchObject({ joinCount: 1, joined: true });
    expect((await api.listPostJoiners(invite.id)).map((person) => person.id)).toEqual(['demo-joy']);
    expect(await api.toggleJoinPost(invite.id)).toBe(false);
    expect(await api.toggleJoinPost(invite.id)).toBe(true);

    await api.signInDemo('demo-paolo');
    const notes = (await api.listNotifications()).filter((item) => item.type === 'invite');
    expect(notes).toHaveLength(1);
    expect(notes[0]?.title).toBe('Joy Mendoza is joining you');
  });

  it('seeds Tagum with invites and groups that are looking for people', async () => {
    const api = createDemoApi(memory());
    await api.signInDemo('demo-paolo');
    const posts = await api.listPosts({ city: 'tagum', sport: 'all', followingOnly: false });
    expect(posts.filter((post) => post.kind === 'invite').length).toBeGreaterThanOrEqual(2);
    expect(posts.some((post) => post.communityName === 'Tagum Weekend Hikers')).toBe(true);
    await expect(api.toggleJoinPost('post-club-run')).rejects.toThrow(/not available/);
  });
});

describe('demo: court owner account', () => {
  const tomorrow = () => addDay(courtToday(new Date()), 1);

  it('keeps court tools on the court owner account', async () => {
    const api = createDemoApi(memory());
    const player = await api.signInDemo('demo-maya');
    expect(player.accountType).toBe('player');
    await expect(api.listOwnerBookings()).rejects.toThrow(/court owner/);
    await expect(api.setSlotClosed('ven-yard', tomorrow(), 10, true)).rejects.toThrow(/court owner/);
    await expect(
      api.saveVenue({ name: 'My court', city: 'tagum', sports: ['pickleball'], address: '', blurb: '', pricePerHour: 100, pricingType: 'per_hour', openHour: 6, closeHour: 20 }),
    ).rejects.toThrow(/court owner/);

    const owner = await api.signUp({ displayName: 'Lito Courts', username: 'lito_courts', email: 'lito@example.com', password: 'secret1', city: 'tagum', accountType: 'court_owner' });
    expect(owner.accountType).toBe('court_owner');
    const court = await api.saveVenue({ name: 'Lito Covered Court', city: 'tagum', sports: ['basketball'], address: 'Sample', blurb: '', pricePerHour: 250, pricingType: 'per_hour', openHour: 7, closeHour: 20 });
    expect(court).toMatchObject({ ownerId: owner.id, hours: '7:00 AM – 8:00 PM', openHour: 7, closeHour: 20 });
    await expect(api.saveVenue({ ...court, id: 'ven-yard', pricePerHour: 1, sports: ['pickleball'] })).rejects.toThrow(/your own/);
    expect((await api.listVenues()).some((venue) => venue.id === court.id)).toBe(true);
  });

  it('books an open hour once, shows it to the owner, and frees it on cancel', async () => {
    const api = createDemoApi(memory());
    const day = tomorrow();
    await api.signInDemo('demo-maya');
    await expect(api.startCheckout({ kind: 'venue', refId: 'ven-yard', quantity: 1 })).rejects.toThrow(/Pick a day/);
    await expect(api.startCheckout({ kind: 'venue', refId: 'ven-yard', quantity: 1, slot: { day, hour: 18 } })).rejects.toThrow(/already booked/);
    await expect(api.startCheckout({ kind: 'venue', refId: 'ven-yard', quantity: 2, slot: { day, hour: 20 } })).rejects.toThrow(/open 6:00 AM/);

    const draft = await api.startCheckout({ kind: 'venue', refId: 'ven-yard', quantity: 2, slot: { day, hour: 9 } });
    expect(draft).toMatchObject({ subtotal: 700, fee: 49, total: 749 });
    const paid = await api.payDemo(draft.id, 'gcash');
    expect(paid.duplicate).toBe(false);
    expect((await api.payDemo(draft.id, 'gcash')).duplicate).toBe(true);
    const mine = await api.listMyBookings();
    expect(mine).toHaveLength(1);
    expect(mine[0]).toMatchObject({ venueId: 'ven-yard', day, hour: 9, hours: 2, status: 'confirmed', totalPhp: 749 });
    const slots = await api.venueSlots('ven-yard', day);
    expect(slots.filter((slot) => slot.state === 'booked').map((slot) => slot.hour)).toEqual([9, 10, 18, 19]);

    await api.signInDemo('demo-paolo');
    await expect(api.startCheckout({ kind: 'venue', refId: 'ven-yard', quantity: 1, slot: { day, hour: 10 } })).rejects.toThrow(/already booked/);
    await expect(api.cancelBooking(mine[0]!.id)).rejects.toThrow(/not yours/);

    await api.signInDemo('demo-rosa');
    const seen = await api.listOwnerBookings();
    expect(seen.some((row) => row.id === mine[0]!.id && row.userName === 'Maya Santos')).toBe(true);
    expect((await api.listNotifications()).some((item) => item.title === 'New court booking')).toBe(true);
    await expect(api.setSlotClosed('ven-yard', day, 9, true)).rejects.toThrow(/booked/);
    await api.setSlotClosed('ven-yard', day, 12, true);
    expect((await api.venueSlots('ven-yard', day)).find((slot) => slot.hour === 12)?.state).toBe('closed');
    await api.cancelBooking(mine[0]!.id);

    await api.signInDemo('demo-paolo');
    await expect(api.startCheckout({ kind: 'venue', refId: 'ven-yard', quantity: 1, slot: { day, hour: 12 } })).rejects.toThrow(/closed/);
    const retry = await api.startCheckout({ kind: 'venue', refId: 'ven-yard', quantity: 1, slot: { day, hour: 10 } });
    expect(retry.status).toBe('pending');

    await api.signInDemo('demo-maya');
    expect((await api.listMyBookings())[0]?.status).toBe('cancelled');
    expect((await api.listNotifications()).some((item) => item.title === 'Your court booking was cancelled')).toBe(true);
  });

  it('refuses to pay for an hour someone else took first', async () => {
    const api = createDemoApi(memory());
    const day = tomorrow();
    await api.signInDemo('demo-maya');
    const first = await api.startCheckout({ kind: 'venue', refId: 'ven-gym', quantity: 1, slot: { day, hour: 8 } });
    await api.signInDemo('demo-paolo');
    const second = await api.startCheckout({ kind: 'venue', refId: 'ven-gym', quantity: 1, slot: { day, hour: 8 } });
    await api.payDemo(second.id, 'maya');
    await api.signInDemo('demo-maya');
    await expect(api.payDemo(first.id, 'gcash')).rejects.toThrow(/already booked/);
    expect(await api.listMyBookings()).toHaveLength(0);
  });
});

describe('demo: invite spots and downpayments', () => {
  const when = () => new Date(Date.now() + 36 * 60 * 60 * 1000).toISOString();

  it('splits a downpayment 90/10 between the organizer and MOVA', () => {
    expect(downpaymentSplit(200)).toEqual({ downpayment: 200, commission: 20, organizerGets: 180 });
    expect(downpaymentSplit(150)).toEqual({ downpayment: 150, commission: 15, organizerGets: 135 });
    expect(downpaymentSplit(55)).toEqual({ downpayment: 55, commission: 6, organizerGets: 49 });
  });

  it('labels the meeting place by sport and counts spots', () => {
    expect(meetLabel('hiking')).toBe('Pick-up point');
    expect(meetLabel('running')).toBe('Start zone');
    expect(meetLabel('basketball')).toBe('Court');
    expect(destinationLabel('hiking')).toBe('Trail');
    expect(destinationLabel('zumba')).toBeNull();
    expect(spots(15, 20)).toMatchObject({ label: '15/20 joined', left: 5, full: false });
    expect(spots(20, 20)).toMatchObject({ left: 0, full: true });
    expect(spots(3, null)).toMatchObject({ label: '3 joining', limit: null });
  });

  it('checks the organizer settings', async () => {
    const api = createDemoApi(memory());
    await api.signInDemo('demo-paolo');
    const base = { city: 'tagum' as const, sport: 'hiking' as const, body: 'Ridge hike, shared ride.', communityId: null, mediaUrl: null, kind: 'invite' as const, inviteAt: when(), invitePlace: 'Terminal gate' };
    await expect(api.createPost({ ...base, spotLimit: 1 })).rejects.toThrow(/Spot limit/);
    await expect(api.createPost({ ...base, downpaymentPhp: 200 })).rejects.toThrow(/spot limit/);
    await expect(api.createPost({ ...base, spotLimit: 10, downpaymentPhp: 5 })).rejects.toThrow(/downpayment/);
    const post = await api.createPost({ ...base, spotLimit: 10, downpaymentPhp: 200, inviteDestination: 'Ridge trail' });
    expect(post).toMatchObject({ spotLimit: 10, downpaymentPhp: 200, inviteDestination: 'Ridge trail' });
  });

  it('holds a paid spot only after the player confirms the downpayment, and stops at the limit', async () => {
    const api = createDemoApi(memory());
    await api.signInDemo('demo-paolo');
    const post = await api.createPost({ city: 'tagum', sport: 'hiking', body: 'Two seats left in the van.', communityId: null, mediaUrl: null, kind: 'invite', inviteAt: when(), invitePlace: 'Terminal gate', spotLimit: 2, downpaymentPhp: 150 });

    await api.signInDemo('demo-joy');
    await expect(api.toggleJoinPost(post.id)).rejects.toThrow(/Confirm the ₱150 downpayment/);
    await expect(api.toggleJoinPost(post.id, 100)).rejects.toThrow(/Confirm/);
    expect(await api.toggleJoinPost(post.id, 150)).toBe(true);
    await api.signInDemo('demo-bea');
    expect(await api.toggleJoinPost(post.id, 150)).toBe(true);
    await api.signInDemo('demo-migs');
    await expect(api.toggleJoinPost(post.id, 150)).rejects.toThrow(/All 2 spots are taken/);
    expect(await api.getPost(post.id)).toMatchObject({ joinCount: 2 });

    await api.signInDemo('demo-bea');
    expect(await api.toggleJoinPost(post.id)).toBe(false);
    await api.signInDemo('demo-migs');
    expect(await api.toggleJoinPost(post.id, 150)).toBe(true);
  });

  it('seeds the Tagum ridge hike with spots taken and a downpayment', async () => {
    const api = createDemoApi(memory());
    await api.signInDemo('demo-paolo');
    expect(await api.getPost('post-hike-joiners')).toMatchObject({ spotLimit: 20, downpaymentPhp: 200, joinCount: 13 });
    const free = await api.createPost({ city: 'tagum', sport: 'running', body: 'Easy loop this morning.', communityId: null, mediaUrl: null, kind: 'activity', invitePlace: 'Plaza loop' });
    expect(free).toMatchObject({ invitePlace: 'Plaza loop', spotLimit: null, downpaymentPhp: null });
  });
});

describe('demo: groups for clubs, teams and organizations', () => {
  it('labels the meeting place by sport and checks the details', () => {
    expect(homeBaseLabel('hiking')).toBe('Usual pick-up point');
    expect(homeBaseLabel('basketball')).toBe('Home court');
    expect(groupNameIdeas('running', 'Tagum City')[0]).toBe('Tagum Run Club');
    expect(groupProblem({ name: 'ab', city: 'tagum', sport: 'running', description: 'Long enough' })).toMatch(/name/);
    expect(groupProblem({ name: 'Tagum Hoops', city: 'tagum', sport: 'basketball', description: 'Team', schedule: 'x'.repeat(90) })).toMatch(/Say what/);
  });

  it('creates a team that people ask to join, and an owner lets them in', async () => {
    const api = createDemoApi(memory());
    await api.signInDemo('demo-paolo');
    const team = await api.createCommunity({
      name: 'Tagum Hoops Team',
      city: 'tagum',
      sport: 'basketball',
      description: 'League team, practice twice a week.',
      homeBase: 'Tagum gym',
      schedule: 'Tuesdays, 7:00 PM',
      level: 'competitive',
      kind: 'team',
      joinPolicy: 'request',
    });
    expect(team).toMatchObject({ kind: 'team', joinPolicy: 'request', homeBase: 'Tagum gym', schedule: 'Tuesdays, 7:00 PM', level: 'competitive', myRole: 'owner' });

    await api.signInDemo('demo-joy');
    expect(await api.joinCommunity(team.id)).toBe('requested');
    expect(await api.getCommunity(team.id)).toMatchObject({ myRole: null, requested: true, memberCount: 1 });
    expect(await api.listJoinRequests(team.id)).toEqual([]);

    await api.signInDemo('demo-paolo');
    expect((await api.listJoinRequests(team.id)).map((person) => person.id)).toEqual(['demo-joy']);
    expect((await api.listNotifications()).some((item) => item.title === 'Joy Mendoza asked to join Tagum Hoops Team')).toBe(true);
    await api.answerJoinRequest(team.id, 'demo-joy', true);
    expect(await api.listJoinRequests(team.id)).toEqual([]);

    await api.signInDemo('demo-joy');
    expect(await api.getCommunity(team.id)).toMatchObject({ myRole: 'member', requested: false, memberCount: 2 });
  });

  it('lets anyone join an open club, and a player take back a request', async () => {
    const api = createDemoApi(memory());
    await api.signInDemo('demo-joy');
    expect(await api.joinCommunity('com-tagum-run')).toBe('joined');
    expect(await api.joinCommunity('com-office-runners')).toBe('requested');
    await api.cancelJoinRequest('com-office-runners');
    expect(await api.getCommunity('com-office-runners')).toMatchObject({ requested: false, kind: 'organization' });
    await expect(api.answerJoinRequest('com-office-runners', 'demo-rico', true)).rejects.toThrow(/owner or moderator/);
  });
});

// Ported from pull request #20 (post photo framing).
describe('post photo framing', () => {
  it('keeps a chosen crop and drops values that cannot be shown', () => {
    expect(normalizeFraming({ aspect: 1.7778, zoom: 1.5, offsetX: -0.4, offsetY: 0.2 })).toEqual({ aspect: 1.7778, zoom: 1.5, offsetX: -0.4, offsetY: 0.2 });
    expect(normalizeFraming({ aspect: 9, zoom: 1, offsetX: 0, offsetY: 0 })).toBeNull();
    expect(normalizeFraming(null)).toBeNull();
    expect(framingFromColumns({})).toBeNull();
    expect(framingFromColumns({ crop_aspect: 1, crop_zoom: 2, crop_offset_x: 1, crop_offset_y: -1 })).toEqual({ aspect: 1, zoom: 2, offsetX: 1, offsetY: -1 });
    expect(framingColumns(null)).toEqual({ crop_aspect: null, crop_zoom: null, crop_offset_x: null, crop_offset_y: null });
  });

  it('saves framing with a new post and leaves older photos unframed', async () => {
    const api = createDemoApi(memory());
    await api.signInDemo('demo-joy');
    const framed = await api.createPost({ city: 'tagum', sport: 'hiking', body: 'Hike for sweat on the ridge.', communityId: null, mediaUrl: 'sample:hike', mediaFraming: { ...DEFAULT_POST_FRAMING, zoom: 1.8, offsetY: -0.6 } });
    expect(framed.media[0]).toMatchObject({ url: 'sample:hike', framing: { aspect: DEFAULT_POST_FRAMING.aspect, zoom: 1.8, offsetX: 0, offsetY: -0.6 } });
    const plain = await api.createPost({ city: 'tagum', sport: 'hiking', body: 'Trail photo with no framing yet.', communityId: null, mediaUrl: 'sample:hike' });
    expect(plain.media[0]?.framing ?? null).toBeNull();
    const older = await api.getPost('post-hike-joiners');
    expect(older?.media[0]?.framing ?? null).toBeNull();
    await expect(api.createPost({ city: 'tagum', sport: 'hiking', body: 'Bad frame here.', communityId: null, mediaUrl: 'sample:hike', mediaFraming: { aspect: 9, zoom: 1, offsetX: 0, offsetY: 0 } })).rejects.toThrow(/framing/);
  });
});
