import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { createDemoApi, type DemoStorage } from '../src/data/demoStore';
import { AREAS, areasFor, findArea, isAreaInCity } from '../src/domain/areas';
import {
  areaDistanceKm,
  areaLockedMessage,
  areaLockedUntil,
  isAreaChange,
  bandsFor,
  cancelProblem,
  cleanPartnerSettings,
  cooldownEndsAt,
  distanceBand,
  distanceLabel,
  filterPartners,
  hash32,
  invitePartnerProblem,
  inviteState,
  pairKey,
  partnerFitsMe,
  partnerSettingsProblem,
  radarAngle,
  radarOffset,
  respondProblem,
  roundKm,
  roundedAreaKm,
  sortPartners,
  type InviteRow,
} from '../src/domain/partners';
import type { PartnerFilter } from '../src/domain/types';

function memory(): DemoStorage {
  const bag = new Map<string, string>();
  return {
    getItem: (key) => bag.get(key) ?? null,
    setItem: (key, value) => void bag.set(key, value),
    removeItem: (key) => void bag.delete(key),
  };
}

const ALL: PartnerFilter = { sport: 'all', fitsMyLevel: false, maxKm: 25 };

describe('areas', () => {
  it('lists neighbourhoods for both cities with unique codes', () => {
    expect(areasFor('davao').map((area) => area.label)).toEqual(
      expect.arrayContaining(['Poblacion', 'Bajada', 'Lanang', 'Buhangin', 'Matina', 'Ecoland', 'Talomo', 'Toril']),
    );
    expect(areasFor('tagum').map((area) => area.label)).toEqual(
      expect.arrayContaining(['Magugpo Poblacion', 'Visayan Village', 'Apokon', 'Mankilam', 'La Filipina', 'Canocotan']),
    );
    expect(new Set(AREAS.map((area) => area.code)).size).toBe(AREAS.length);
  });

  it('checks that an area belongs to the city', () => {
    expect(findArea('tagum-apokon')?.city).toBe('tagum');
    expect(findArea('nowhere')).toBeNull();
    expect(isAreaInCity('tagum', 'tagum-apokon')).toBe(true);
    expect(isAreaInCity('davao', 'tagum-apokon')).toBe(false);
    expect(isAreaInCity('davao', null)).toBe(false);
  });

  it('keeps the server copy of the area centres in step', () => {
    const sql = readFileSync(join(import.meta.dirname, '..', 'supabase/migrations/0016_partner_matching.sql'), 'utf8');
    for (const area of AREAS) {
      const row = new RegExp(`\\('${area.code}', '${area.city}', '[^']+', ([0-9.]+), ([0-9.]+)\\)`).exec(sql);
      expect(row, area.code).not.toBeNull();
      expect(Number(row![1])).toBeCloseTo(area.lat, 6);
      expect(Number(row![2])).toBeCloseTo(area.lng, 6);
    }
  });
});

describe('distance', () => {
  it('measures between area centres', () => {
    expect(areaDistanceKm('tagum-magugpo', 'tagum-magugpo')).toBe(0);
    expect(areaDistanceKm('tagum-magugpo', 'nowhere')).toBeNull();
    expect(areaDistanceKm('tagum-magugpo', 'davao-poblacion')!).toBeGreaterThan(40);
  });

  it('rounds so it never pins anyone down', () => {
    expect(roundKm(0)).toBe(0);
    expect(roundKm(0.9)).toBe(0);
    expect(roundKm(1)).toBe(1);
    expect(roundKm(2.6)).toBe(3);
    expect(roundKm(9.6)).toBe(10);
    expect(roundKm(10.2)).toBe(10);
    expect(roundKm(12.4)).toBe(10);
    expect(roundKm(12.6)).toBe(15);
    expect(roundKm(17.4)).toBe(15);
    expect(roundKm(Number.NaN)).toBe(0);
  });

  it('labels rounded distances in plain words', () => {
    expect(distanceLabel(0)).toBe('Under 1 km');
    expect(distanceLabel(3)).toBe('About 3 km');
    expect(distanceLabel(15)).toBe('About 15 km');
    expect(roundedAreaKm('tagum-magugpo', 'tagum-apokon')).toBe(3);
    expect(roundedAreaKm('tagum-magugpo', 'tagum-madaum')).toBe(9);
  });

  it('puts distances on radar rings', () => {
    expect(distanceBand(0)).toBe(0);
    expect(distanceBand(2)).toBe(0);
    expect(distanceBand(3)).toBe(1);
    expect(distanceBand(5)).toBe(1);
    expect(distanceBand(10)).toBe(2);
    expect(distanceBand(15)).toBe(3);
    expect(distanceBand(400)).toBe(3);
    expect(bandsFor(5)).toEqual([2, 5]);
    expect(bandsFor(10)).toEqual([2, 5, 10]);
    expect(bandsFor(25)).toEqual([2, 5, 10, 25]);
  });

  it('gives each player a stable angle that does not depend on place', () => {
    expect(hash32('')).toBe(0x811c9dc5);
    expect(hash32('a')).toBe(0xe40c292c);
    const angle = radarAngle('demo-paolo', 'demo-joy');
    expect(angle).toBe(radarAngle('demo-paolo', 'demo-joy'));
    expect(angle).toBeGreaterThanOrEqual(0);
    expect(angle).toBeLessThan(360);
    expect(Number.isInteger(angle)).toBe(true);
    const offset = radarOffset('demo-paolo', 'demo-joy');
    expect(offset).toBeGreaterThanOrEqual(0.25);
    expect(offset).toBeLessThanOrEqual(0.75);
  });
});

describe('settings', () => {
  const base = { looking: true, city: 'tagum' as const, area: 'tagum-apokon', sports: ['running' as const], note: ' Easy runs ' };

  it('needs an area in the city and a sport while looking', () => {
    expect(partnerSettingsProblem(base)).toBeNull();
    expect(partnerSettingsProblem({ ...base, area: null })).toBe('Pick your area so we can show rough distances.');
    expect(partnerSettingsProblem({ ...base, area: 'davao-toril' })).toBe('Pick an area in your city.');
    expect(partnerSettingsProblem({ ...base, sports: [] })).toBe('Pick at least one sport.');
    expect(partnerSettingsProblem({ ...base, looking: false, area: null, sports: [] })).toBeNull();
  });

  it('keeps the note under 140 characters and trims it', () => {
    expect(partnerSettingsProblem({ ...base, note: 'x'.repeat(141) })).toBe('Keep your note under 140 characters.');
    expect(partnerSettingsProblem({ ...base, note: 'x'.repeat(140) })).toBeNull();
    const cleaned = cleanPartnerSettings({ ...base, sports: ['running', 'running'] });
    expect(cleaned).toEqual({ ok: true, value: { ...base, note: 'Easy runs', sports: ['running'] } });
  });
});

describe('filters', () => {
  const cards = [
    { id: 'a', displayName: 'Ana', km: 0, sports: ['basketball' as const], skills: { basketball: 'competitive' as const } },
    { id: 'b', displayName: 'Ben', km: 4, sports: ['basketball' as const, 'running' as const], skills: { basketball: 'beginner' as const, running: 'intermediate' as const } },
    { id: 'c', displayName: 'Cel', km: 15, sports: ['running' as const], skills: {} },
  ];
  const mine = { basketball: 'competitive' as const, running: 'intermediate' as const };

  it('filters by sport and distance', () => {
    expect(filterPartners(cards, { ...ALL, sport: 'running' }, mine).map((card) => card.id)).toEqual(['b', 'c']);
    expect(filterPartners(cards, { ...ALL, maxKm: 5 }, mine).map((card) => card.id)).toEqual(['a', 'b']);
    expect(filterPartners(cards, { ...ALL, maxKm: 999 }, mine)).toHaveLength(3);
    expect(filterPartners([...cards, { ...cards[0]!, id: 'far', km: 30 }], { ...ALL, maxKm: 999 }, mine)).toHaveLength(3);
  });

  it('keeps players at my level or one step up', () => {
    expect(filterPartners(cards, { ...ALL, fitsMyLevel: true }, mine).map((card) => card.id)).toEqual(['a', 'b']);
    expect(filterPartners(cards, { ...ALL, sport: 'basketball', fitsMyLevel: true }, mine).map((card) => card.id)).toEqual(['a']);
    expect(partnerFitsMe({ basketball: 'competitive' }, {}, ['basketball'], 'all')).toBe(false);
    expect(partnerFitsMe({ running: 'competitive' }, { running: 'intermediate' }, ['running'], 'running')).toBe(true);
    expect(partnerFitsMe({ running: 'beginner' }, { running: 'competitive' }, ['running'], 'running')).toBe(false);
  });

  it('sorts closest first, then by name', () => {
    expect(sortPartners([cards[2]!, cards[1]!, { ...cards[0]!, km: 4, displayName: 'Abe' }]).map((card) => card.displayName)).toEqual(['Abe', 'Ben', 'Cel']);
  });
});

describe('invite state machine', () => {
  const now = new Date('2026-12-15T00:00:00Z');
  const row = (status: InviteRow['status'], fromId = 'me', toId = 'them', respondedAt: string | null = null): InviteRow => ({
    fromId,
    toId,
    status,
    createdAt: '2026-12-01T00:00:00Z',
    respondedAt,
  });

  it('reads the state from either side', () => {
    expect(inviteState(undefined, 'me')).toBe('none');
    expect(inviteState(row('pending'), 'me')).toBe('sent');
    expect(inviteState(row('pending'), 'them')).toBe('received');
    expect(inviteState(row('accepted'), 'me')).toBe('matched');
    expect(inviteState(row('accepted'), 'them')).toBe('matched');
  });

  it('holds a declined invite for 14 days, for the person who was declined only', () => {
    const declined = row('declined', 'me', 'them', '2026-12-10T00:00:00Z');
    expect(cooldownEndsAt(declined)?.toISOString()).toBe('2026-12-24T00:00:00.000Z');
    expect(inviteState(declined, 'me', now)).toBe('declined');
    expect(inviteState(declined, 'me', new Date('2026-12-24T00:00:01Z'))).toBe('none');
    expect(inviteState(declined, 'them', now)).toBe('none');
  });

  it('says who may invite whom', () => {
    const ok = { viewerId: 'me', targetId: 'them', viewerLooking: true, targetLooking: true, targetHidden: false, blocked: false, row: null, now };
    expect(invitePartnerProblem(ok)).toBeNull();
    expect(invitePartnerProblem({ ...ok, viewerId: null })).toBe('Sign in to find partners.');
    expect(invitePartnerProblem({ ...ok, targetId: 'me' })).toBe('You cannot invite yourself.');
    expect(invitePartnerProblem({ ...ok, blocked: true })).toBe('That player is not available.');
    expect(invitePartnerProblem({ ...ok, targetHidden: true })).toBe('That player is not available.');
    expect(invitePartnerProblem({ ...ok, viewerLooking: false })).toBe('Turn on Looking for partners first.');
    expect(invitePartnerProblem({ ...ok, targetLooking: false })).toBe('That player is not looking for partners right now.');
    expect(invitePartnerProblem({ ...ok, row: row('pending') })).toBe('You already invited this player.');
    expect(invitePartnerProblem({ ...ok, row: row('pending', 'them', 'me') })).toBe('They already invited you. Accept their invite instead.');
    expect(invitePartnerProblem({ ...ok, row: row('accepted') })).toBe('You are already partners.');
    expect(invitePartnerProblem({ ...ok, row: row('declined', 'me', 'them', '2026-12-10T00:00:00Z') })).toBe('They said not now. You can invite them again later.');
    // The person who said no can change their mind straight away.
    expect(invitePartnerProblem({ ...ok, row: row('declined', 'them', 'me', '2026-12-10T00:00:00Z') })).toBeNull();
  });

  it('lets only the invited player answer, and only the sender cancel', () => {
    expect(respondProblem({ viewerId: 'them', row: row('pending'), blocked: false, senderAvailable: true })).toBeNull();
    expect(respondProblem({ viewerId: 'me', row: row('pending'), blocked: false, senderAvailable: true })).toBe('That invite is no longer open.');
    expect(respondProblem({ viewerId: 'them', row: row('accepted'), blocked: false, senderAvailable: true })).toBe('That invite is no longer open.');
    expect(respondProblem({ viewerId: 'them', row: row('pending'), blocked: true, senderAvailable: true })).toBe('That player is not available.');
    expect(cancelProblem({ viewerId: 'me', row: row('pending') })).toBeNull();
    expect(cancelProblem({ viewerId: 'them', row: row('pending') })).toBe('There is no invite to cancel.');
    expect(cancelProblem({ viewerId: 'me', row: row('accepted') })).toBe('There is no invite to cancel.');
  });

  it('keys a pair the same way round as direct chats', () => {
    expect(pairKey('b', 'a')).toBe('a:b');
    expect(pairKey('a', 'b')).toBe('a:b');
  });
});

describe('area change limit', () => {
  const now = new Date('2026-12-15T12:00:00Z');
  const daysAgo = (days: number) => new Date(now.getTime() - days * 86_400_000).toISOString();

  it('counts only a move to a different area as a new pick', () => {
    expect(isAreaChange(null, 'tagum-magugpo')).toBe(true);
    expect(isAreaChange('tagum-magugpo', 'tagum-apokon')).toBe(true);
    expect(isAreaChange('tagum-magugpo', 'tagum-magugpo')).toBe(false);
    expect(isAreaChange('tagum-magugpo', null)).toBe(false);
  });

  it('allows two picks in any 7 days', () => {
    expect(areaLockedUntil([], now)).toBeNull();
    expect(areaLockedUntil([{ changedAt: daysAgo(1) }], now)).toBeNull();
    const locked = areaLockedUntil([{ changedAt: daysAgo(3) }, { changedAt: daysAgo(1) }], now);
    expect(locked?.toISOString()).toBe(new Date(Date.parse(daysAgo(3)) + 7 * 86_400_000).toISOString());
    expect(areaLockedUntil([{ changedAt: daysAgo(8) }, { changedAt: daysAgo(1) }], now)).toBeNull();
  });

  it('says when the next change is allowed', () => {
    expect(areaLockedMessage(new Date('2026-12-21T04:00:00Z'))).toBe('You can pick a new area twice a week. You can change it again on Mon, Dec 21.');
  });
});

describe('partner matching in the demo', () => {
  async function as(userId: string, storage = memory()) {
    const api = createDemoApi(storage);
    await api.signInDemo(userId);
    return api;
  }

  it('shows Paolo nearby players at different distances, closest first', async () => {
    const paolo = await as('demo-paolo');
    const cards = await paolo.listPartners(ALL);
    expect(cards.map((card) => card.id)).toEqual(['demo-bea', 'demo-carlo', 'demo-joy', 'demo-migs', 'demo-rosa']);
    expect(cards.map((card) => card.distanceLabel)).toEqual(['Under 1 km', 'About 2 km', 'About 3 km', 'About 4 km', 'About 9 km']);
    expect(new Set(cards.map((card) => card.band)).size).toBeGreaterThanOrEqual(3);
    expect(cards.find((card) => card.id === 'demo-joy')?.invite).toBe('sent');
    expect(cards.find((card) => card.id === 'demo-migs')?.invite).toBe('received');
    expect(cards.find((card) => card.id === 'demo-carlo')?.invite).toBe('none');
  });

  it('never sends an area or coordinates to the client', async () => {
    const paolo = await as('demo-paolo');
    const cards = await paolo.listPartners(ALL);
    const invites = await paolo.listPartnerInvites();
    for (const payload of [cards, invites]) {
      const json = JSON.stringify(payload);
      expect(json).not.toMatch(/"(area|lat|lng|homeLat|homeLng)"/);
      expect(json).not.toMatch(/tagum-|davao-|Apokon|Mankilam|Magugpo|Madaum|La Filipina/);
    }
    for (const card of cards) {
      expect(Object.keys(card).sort()).toEqual(
        ['angle', 'avatarColor', 'avatarUrl', 'band', 'city', 'displayName', 'distanceLabel', 'id', 'invite', 'km', 'note', 'skills', 'sports', 'username'].sort(),
      );
    }
  });

  it('leaves out private, not-looking, far-away and blocked players', async () => {
    const paolo = await as('demo-paolo');
    const ids = (await paolo.listPartners(ALL)).map((card) => card.id);
    expect(ids).not.toContain('demo-amina'); // private profile
    expect(ids).not.toContain('demo-paolo');
    expect(ids).not.toContain('demo-maya'); // Davao, too far
    const maya = await as('demo-maya');
    expect((await maya.listPartners(ALL)).map((card) => card.id)).not.toContain('demo-kenji'); // not looking
    await paolo.block('demo-carlo');
    expect((await paolo.listPartners(ALL)).map((card) => card.id)).not.toContain('demo-carlo');
  });

  it('a block from the other side hides you too', async () => {
    const storage = memory();
    const carlo = await as('demo-carlo', storage);
    await carlo.block('demo-paolo');
    const paolo = await as('demo-paolo', storage);
    expect((await paolo.listPartners(ALL)).map((card) => card.id)).not.toContain('demo-carlo');
  });

  it('Fits my level visibly changes Paolo’s list', async () => {
    const paolo = await as('demo-paolo');
    const fits = await paolo.listPartners({ ...ALL, fitsMyLevel: true });
    expect(fits.map((card) => card.id)).toEqual(['demo-carlo', 'demo-joy']);
    expect((await paolo.listPartners({ ...ALL, maxKm: 5 })).map((card) => card.id)).not.toContain('demo-rosa');
    expect((await paolo.listPartners({ ...ALL, sport: 'running' })).map((card) => card.id)).toEqual(['demo-joy']);
  });

  it('turning Looking off hides you at once, and you see nobody', async () => {
    const storage = memory();
    const joy = await as('demo-joy', storage);
    const settings = await joy.getPartnerSettings();
    expect(settings).toMatchObject({ looking: true, city: 'tagum', area: 'tagum-apokon' });
    await joy.savePartnerSettings({ ...settings, looking: false });
    expect(await joy.listPartners(ALL)).toEqual([]);
    const paolo = await as('demo-paolo', storage);
    expect((await paolo.listPartners(ALL)).map((card) => card.id)).not.toContain('demo-joy');
  });

  it('limits new area picks to twice a week, even after clearing the area', async () => {
    const paolo = await as('demo-paolo');
    const start = await paolo.getPartnerSettings();
    expect(start.areaLockedUntil).toBeNull();
    const { updatedAt: _u, areaLockedUntil: _l, ...base } = start;
    await paolo.savePartnerSettings({ ...base, area: 'tagum-apokon' });
    const second = await paolo.savePartnerSettings({ ...base, area: 'tagum-mankilam' });
    expect(second.areaLockedUntil).not.toBeNull();
    await expect(paolo.savePartnerSettings({ ...base, area: 'tagum-visayan-village' })).rejects.toThrow('twice a week');
    await paolo.savePartnerSettings({ ...base, area: 'tagum-mankilam', note: 'Still here' });
    await paolo.savePartnerSettings({ ...base, looking: false, area: null });
    await expect(paolo.savePartnerSettings({ ...base, area: 'tagum-magugpo' })).rejects.toThrow('twice a week');
    expect((await paolo.savePartnerSettings({ ...base, area: 'tagum-mankilam' })).area).toBe('tagum-mankilam');
  });

  it('checks settings before saving', async () => {
    const liza = await as('demo-liza');
    await expect(liza.savePartnerSettings({ looking: true, city: 'davao', area: 'tagum-apokon', sports: ['zumba'], note: '' })).rejects.toThrow('Pick an area in your city.');
    await expect(liza.savePartnerSettings({ looking: true, city: 'davao', area: 'davao-lanang', sports: ['zumba'], note: 'x'.repeat(141) })).rejects.toThrow('140');
    const rico = await as('demo-rico');
    expect(await rico.getPartnerSettings()).toMatchObject({ looking: false, area: null, city: 'davao' });
  });

  it('shows Paolo the incoming invite from Migs', async () => {
    const paolo = await as('demo-paolo');
    const invites = await paolo.listPartnerInvites();
    expect(invites.map((invite) => invite.person.id)).toEqual(['demo-migs']);
    expect(invites[0]!.distanceLabel).toBe('About 4 km');
  });

  it('invite then accept opens a direct chat both can read, and a third player cannot', async () => {
    const storage = memory();
    const paolo = await as('demo-paolo', storage);
    expect(await paolo.getDirectChatWith('demo-carlo')).toBeNull();
    await paolo.invitePartner('demo-carlo');
    await expect(paolo.invitePartner('demo-carlo')).rejects.toThrow('You already invited this player.');
    expect((await paolo.listPartners(ALL)).find((card) => card.id === 'demo-carlo')?.invite).toBe('sent');

    const carlo = await as('demo-carlo', storage);
    expect((await carlo.listPartnerInvites()).map((invite) => invite.person.id)).toContain('demo-paolo');
    await expect(carlo.invitePartner('demo-paolo')).rejects.toThrow('They already invited you');
    const threadId = await carlo.respondPartnerInvite('demo-paolo', true);
    expect(threadId).toBeTruthy();
    expect((await carlo.getChat(threadId!))?.kind).toBe('direct');
    await carlo.sendChatMessage(threadId!, 'Game tonight?');

    const paoloAgain = await as('demo-paolo', storage);
    expect(await paoloAgain.getDirectChatWith('demo-carlo')).toBe(threadId);
    expect((await paoloAgain.listChatMessages(threadId!)).map((message) => message.body)).toEqual(['Game tonight?']);
    expect((await paoloAgain.listPartners(ALL)).find((card) => card.id === 'demo-carlo')?.invite).toBe('matched');
    expect((await paoloAgain.listChats()).some((chat) => chat.id === threadId)).toBe(true);

    const joy = await as('demo-joy', storage);
    expect(await joy.getChat(threadId!)).toBeNull();
    await expect(joy.listChatMessages(threadId!)).rejects.toThrow();
    expect(await joy.getDirectChatWith('demo-carlo')).toBeNull();
  });

  it('declining opens no chat and holds a new invite for 14 days', async () => {
    const storage = memory();
    const paolo = await as('demo-paolo', storage);
    expect(await paolo.respondPartnerInvite('demo-migs', false)).toBeNull();
    expect(await paolo.listPartnerInvites()).toEqual([]);
    expect(await paolo.getDirectChatWith('demo-migs')).toBeNull();

    const migs = await as('demo-migs', storage);
    expect((await migs.listPartners(ALL)).find((card) => card.id === 'demo-paolo')?.invite).toBe('declined');
    await expect(migs.invitePartner('demo-paolo')).rejects.toThrow('They said not now');

    // The player who said no can invite straight away.
    await paolo.invitePartner('demo-migs');
    expect((await paolo.listPartners(ALL)).find((card) => card.id === 'demo-migs')?.invite).toBe('sent');
    await paolo.cancelPartnerInvite('demo-migs');
    expect((await paolo.listPartners(ALL)).find((card) => card.id === 'demo-migs')?.invite).toBe('none');
    await expect(paolo.cancelPartnerInvite('demo-migs')).rejects.toThrow('There is no invite to cancel.');
  });

  it('a block cancels pending invites between the pair', async () => {
    const storage = memory();
    const paolo = await as('demo-paolo', storage);
    await paolo.block('demo-migs');
    expect(await paolo.listPartnerInvites()).toEqual([]);
    await paolo.unblock('demo-migs');
    expect(await paolo.listPartnerInvites()).toEqual([]);
    await paolo.block('demo-joy');
    await paolo.unblock('demo-joy');
    expect((await paolo.listPartners(ALL)).find((card) => card.id === 'demo-joy')?.invite).toBe('none');
  });

  it('refuses invites to people who are not looking or are blocked', async () => {
    const storage = memory();
    const maya = await as('demo-maya', storage);
    await expect(maya.invitePartner('demo-kenji')).rejects.toThrow('not looking');
    await expect(maya.invitePartner('demo-amina')).rejects.toThrow('not available');
    await expect(maya.invitePartner('demo-maya')).rejects.toThrow('yourself');
    await maya.block('demo-nilo');
    await expect(maya.invitePartner('demo-nilo')).rejects.toThrow('not available');
    const rico = await as('demo-rico', storage);
    await expect(rico.invitePartner('demo-nilo')).rejects.toThrow('Turn on Looking');
  });

  it('keeps Maya and Paolo matched, with their seeded chat', async () => {
    const maya = await as('demo-maya');
    expect(await maya.getDirectChatWith('demo-paolo')).toBe('chat-direct-maya-paolo');
    expect((await maya.listPartnerInvites()).map((invite) => invite.person.id)).toEqual(['demo-omar']);
  });

  it('adds partner data to demo data saved before matching existed', async () => {
    const storage = memory();
    const first = await as('demo-paolo', storage);
    await first.listPartners(ALL);
    const saved = JSON.parse(storage.getItem('mova.demo.v1')!);
    delete saved.partnerSettings;
    delete saved.partnerInvites;
    storage.setItem('mova.demo.v1', JSON.stringify(saved));
    const again = createDemoApi(storage);
    expect((await again.listPartners(ALL)).length).toBeGreaterThan(0);
  });
});
