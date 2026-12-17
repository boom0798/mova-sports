import { describe, expect, it } from 'vitest';
import { checkedIn, courtPass, justCheckedIn, passReference, sessionPass, walletPasses } from '../src/domain/pass';
import type { EventItem } from '../src/domain/types';

const event = {
  id: 'evt-5k',
  title: 'Plaza easy 5K',
  sport: 'running',
  startsAt: '2026-12-19T22:00:00Z',
  timezone: 'Asia/Manila',
  locationName: 'Freedom Park',
  host: { id: 'demo-paolo', displayName: 'Paolo Reyes' },
  myStatus: 'going',
  myToken: 'mova1.evt-5k.demo-paolo.seed',
} as unknown as EventItem;

describe('passes', () => {
  it('makes a session pass only when you are going', () => {
    const pass = sessionPass(event, 'Running');
    expect(pass?.qr).toBe('mova1.evt-5k.demo-paolo.seed');
    expect(pass?.rows).toEqual([
      { label: 'Date', value: 'SUN 20 DEC' },
      { label: 'Time', value: '6:00 AM' },
      { label: 'Place', value: 'Freedom Park' },
      { label: 'Host', value: 'Paolo Reyes' },
    ]);
    expect(sessionPass({ ...event, myStatus: 'waitlist' }, 'Running')).toBeNull();
  });

  it('turns court bookings into passes with no QR', () => {
    const pass = courtPass({ id: 'b1', venueId: 'ven-gym', venueName: '[DEMO] Tagum Open Gym', userId: 'u', userName: 'Paolo Reyes', day: '2026-12-16', hour: 18, hours: 2, status: 'confirmed', totalPhp: 1000 }, '2026-12-15');
    expect(pass?.title).toBe('Tagum Open Gym');
    expect(pass?.qr).toBeNull();
    expect(pass?.rows[1]).toEqual({ label: 'Time', value: '6:00 PM – 8:00 PM' });
    expect(courtPass({ id: 'b2', venueId: 'v', venueName: 'x', userId: 'u', userName: 'n', day: '2026-12-16', hour: 1, hours: 1, status: 'cancelled', totalPhp: 0 }, '2026-12-15')).toBeNull();
  });

  it('sorts the wallet soonest first and drops empties', () => {
    const later = sessionPass({ ...event, id: 'b', startsAt: '2026-12-25T00:00:00Z' }, 'Running');
    const sooner = sessionPass({ ...event, id: 'a', startsAt: '2026-12-16T00:00:00Z' }, 'Running');
    expect(walletPasses([later, null, sooner]).map((pass) => pass.id)).toEqual(['session-a', 'session-b']);
  });

  it('gives a stable, short reference', () => {
    expect(passReference('evt-5k')).toMatch(/^MV-[0-9A-Z]{4}$/);
    expect(passReference('evt-5k')).toBe(passReference('evt-5k'));
    expect(passReference('evt-5k')).not.toBe(passReference('evt-dink'));
  });

  it('celebrates only on the change to checked in', () => {
    const roster = [{ userId: 'me', displayName: 'Me', username: 'me', status: 'going' as const, waitlistPosition: null, checkedIn: true }];
    expect(checkedIn(roster, 'me')).toBe(true);
    expect(checkedIn(roster, 'you')).toBe(false);
    expect(justCheckedIn(false, true)).toBe(true);
    expect(justCheckedIn(null, true)).toBe(false);
    expect(justCheckedIn(true, true)).toBe(false);
  });
});
