import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { attendanceBoard } from '../src/domain/rankings';
import { PICKLEBALL_NOTE, boardTitle } from '../src/domain/sports';
import { applyRsvp, cancelRsvp, type RsvpRow } from '../src/domain/rsvp';
import { planPush } from '../src/domain/push';
import { evaluateCheckIn, parseAttendanceToken } from '../src/domain/tokens';
import { zonedWallTimeToUtc } from '../src/domain/time';
import { filterFeed } from '../src/domain/visibility';
import { createDemoApi } from '../src/data/demoStore';
import { distanceKmFromGpx } from '../src/domain/gpx';
import { distanceKm, formatPrice, spotsLeft, canEditEventCover, weeklyStats } from '../src/domain/meetups';
import { resolveMode } from '../src/data/mode';
import type { Sport } from '../src/domain/types';

const root = join(import.meta.dirname, '..');

describe('rsvp', () => {
  const event = { id: 'evt', capacity: 2 };

  it('fills capacity and then waitlists, and a cancel promotes the earliest wait', () => {
    let rows: RsvpRow[] = [];
    const first = applyRsvp(rows, event, 'a', 't1', 'n1');
    const second = applyRsvp(first.rows, event, 'b', 't2', 'n2');
    const third = applyRsvp(second.rows, event, 'c', 't3', 'n3');
    expect(first.row.status).toBe('going');
    expect(second.row.status).toBe('going');
    expect(third.row.status).toBe('waitlist');
    expect(third.row.waitlistPosition).toBe(1);
    const again = applyRsvp(third.rows, event, 'c', 't4', 'n4');
    expect(again.row).toEqual(third.row);
    const cancelled = cancelRsvp(third.rows, 'evt', 'a', 't5', 'n5');
    expect(cancelled.promoted?.userId).toBe('c');
    expect(cancelled.promoted?.status).toBe('going');
    expect(cancelled.promoted?.token).toContain('mova1.evt.c.');
  });
});

describe('attendance boards stay separate', () => {
  const people = [
    { userId: 'maya', displayName: 'Maya', username: 'maya', visibility: 'public' as const, deleted: false, demo: true },
    { userId: 'amina', displayName: 'Amina', username: 'amina', visibility: 'private' as const, deleted: false, demo: true },
  ];
  const marks = [
    { userId: 'maya', sport: 'pickleball' as Sport, city: 'davao' as const, eventId: 'p1', checkedIn: true },
    { userId: 'maya', sport: 'running' as Sport, city: 'davao' as const, eventId: 'r1', checkedIn: true },
    { userId: 'amina', sport: 'pickleball' as Sport, city: 'davao' as const, eventId: 'p2', checkedIn: true },
    { userId: 'maya', sport: 'pickleball' as Sport, city: 'davao' as const, eventId: 'p1', checkedIn: true },
  ];

  it('does not mix sports or publish a skill rating', () => {
    const board = attendanceBoard(marks, people, 'pickleball', 'davao');
    expect(board.title).toBe('Pickleball attendance');
    expect(board.title.toLowerCase()).not.toContain('dupr');
    expect(board.verifiedResults).toBeNull();
    expect(board.rows.map((row) => row.userId)).toEqual(['maya']);
    expect(board.rows[0]).toMatchObject({ sessions: 1, kind: 'attendance' });
    expect(board.rows[0]).not.toHaveProperty('rating');
    expect(PICKLEBALL_NOTE).toMatch(/not DUPR/i);
    expect(boardTitle('running')).toBe('Running attendance');
    const running = attendanceBoard(marks, people, 'running', 'davao');
    expect(running.rows[0]?.sessions).toBe(1);
    expect(running.pickleballNote).toBeNull();
  });
});

describe('visibility', () => {
  it('hides blocked people and private profiles', () => {
    const posts = [
      {
        id: '1',
        authorId: 'rico',
        city: 'davao',
        sport: 'running',
        moderationStatus: 'visible' as const,
        author: { id: 'rico', visibility: 'public' as const, deleted: false },
      },
      {
        id: '2',
        authorId: 'amina',
        city: 'tagum',
        sport: 'running',
        moderationStatus: 'visible' as const,
        author: { id: 'amina', visibility: 'private' as const, deleted: false },
      },
    ];
    const visible = filterFeed({ id: 'maya' }, posts, [{ blockerId: 'maya', blockedId: 'rico' }], {
      city: 'all',
      sport: 'all',
      followingOnly: false,
    });
    expect(visible).toEqual([]);
  });
});

describe('push planning', () => {
  it('sends once and treats a repeat as a duplicate', () => {
    const first = planPush({ optIn: true, token: 'ExpoPushToken[abc]', delivery: 'absent', title: 'Spot open', replay: false });
    expect(first).toEqual({ action: 'send', to: 'ExpoPushToken[abc]' });
    const second = planPush({ optIn: true, token: 'ExpoPushToken[abc]', delivery: 'sent', title: 'Spot open', replay: false });
    expect(second).toEqual({ action: 'skip', reason: 'duplicate' });
    expect(planPush({ optIn: false, token: 'ExpoPushToken[abc]', delivery: 'absent', title: 'Spot open', replay: false })).toEqual({
      action: 'skip',
      reason: 'opted_out',
    });
  });
});

describe('check-in', () => {
  it('accepts a matching going token once and rejects strangers', () => {
    const token = 'mova1.evt.maya.nonce';
    expect(parseAttendanceToken(token)?.userId).toBe('maya');
    expect(
      evaluateCheckIn({ token, storedToken: token, status: 'going', alreadyCheckedIn: false, actorCanManage: true }),
    ).toEqual({ ok: true, already: false });
    expect(
      evaluateCheckIn({ token, storedToken: token, status: 'going', alreadyCheckedIn: true, actorCanManage: true }),
    ).toEqual({ ok: true, already: true });
    expect(evaluateCheckIn({ token, storedToken: token, status: 'going', alreadyCheckedIn: false, actorCanManage: false }).ok).toBe(false);
  });
});

describe('time', () => {
  it('reads a Manila wall clock as Philippine time', () => {
    const utc = zonedWallTimeToUtc({ year: 2026, month: 11, day: 22, hour: 6, minute: 30 }, 'Asia/Manila');
    expect(utc.toISOString()).toBe('2026-11-21T22:30:00.000Z');
  });
});

describe('mode', () => {
  it('stays in demo until a real project URL and anon key are set', () => {
    expect(resolveMode({ url: '', anonKey: '' })).toBe('demo');
    expect(resolveMode({ url: 'https://YOUR_PROJECT.supabase.co', anonKey: 'your-anon-key' })).toBe('demo');
    expect(resolveMode({ url: 'https://abcd.supabase.co', anonKey: 'eyJhbGciOiJIUzI1NiJ9.demo' })).toBe('live');
  });
});

describe('demo product', () => {
  it('keeps sample players labeled and the boards honest', async () => {
    const api = createDemoApi();
    await api.signInDemo('demo-maya');
    const pulse = await api.listPosts({ city: 'davao', sport: 'all', followingOnly: false });
    expect(pulse.some((post) => post.authorId === 'demo-amina')).toBe(false);
    expect(pulse.every((post) => post.author.isDemo)).toBe(true);
    const board = await api.board('pickleball', 'davao');
    expect(board.some((row) => row.userId === 'demo-amina')).toBe(false);
    expect(board[0]?.kind).toBe('attendance');
    expect(JSON.stringify(board).toLowerCase()).not.toContain('dupr');
    const event = await api.getEvent('evt-dink');
    expect(event?.goingCount).toBe(8);
    expect(event?.capacity).toBe(8);
    await api.signInDemo('demo-paolo');
    const joined = await api.rsvp('evt-dink');
    expect(joined.status).toBe('waitlist');
    await api.signInDemo('demo-maya');
    await api.cancelRsvp('evt-dink');
    const paolo = await api.getEvent('evt-dink');
    await api.signInDemo('demo-paolo');
    const after = await api.getEvent('evt-dink');
    expect(after?.myStatus).toBe('going');
    expect(paolo).toBeTruthy();
    const hidden = await api.listPosts({ city: 'all', sport: 'all', followingOnly: false });
    expect(hidden.some((post) => post.id === 'post-private')).toBe(false);
  });
});

describe('meetups', () => {
  it('shows Free in pesos and hides distance until both places exist', () => {
    expect(formatPrice(null)).toBe('Free');
    expect(formatPrice(0)).toBe('Free');
    expect(formatPrice(150)).toBe('₱150');
    expect(spotsLeft(8, 8)).toBe(0);
    expect(distanceKm(null, { lat: 7.06, lng: 125.6 })).toBeNull();
    const km = distanceKm({ lat: 7.0656, lng: 125.6081 }, { lat: 7.4475, lng: 125.8078 });
    expect(km).toBeGreaterThan(40);
    expect(canEditEventCover({ viewerId: 'maya', hostId: 'maya', steward: false, communityRole: null })).toBe(true);
    expect(canEditEventCover({ viewerId: 'nilo', hostId: 'maya', steward: false, communityRole: 'member' })).toBe(false);
    expect(canEditEventCover({ viewerId: 'liza', hostId: 'maya', steward: false, communityRole: 'moderator' })).toBe(true);
  });

  it('counts a week of attendance without inventing distance', () => {
    const stats = weeklyStats({
      userId: 'maya',
      now: new Date('2026-11-21T00:00:00.000Z'),
      clubCount: 2,
      attendance: [
        { userId: 'maya', eventId: 'a', dayKey: '2026-11-20' },
        { userId: 'maya', eventId: 'a', dayKey: '2026-11-20' },
        { userId: 'paolo', eventId: 'b', dayKey: '2026-11-20' },
      ],
      activities: [{ userId: 'maya', createdAt: '2026-11-20T02:00:00.000Z', distanceKm: 5.2 }],
    });
    expect(stats.clubs).toBe(2);
    expect(stats.sessions).toBe(1);
    expect(stats.distanceKm).toBe(5.2);
  });
});

describe('gpx import', () => {
  it('sums track points into self-logged km', () => {
    const xml = `<?xml version="1.0"?>
<gpx version="1.1"><trk><name>Park loop</name><trkseg>
<trkpt lat="7.0656" lon="125.6081"></trkpt>
<trkpt lat="7.0665" lon="125.6090"></trkpt>
<trkpt lat="7.0674" lon="125.6099"></trkpt>
</trkseg></trk></gpx>`;
    const result = distanceKmFromGpx(xml);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.name).toBe('Park loop');
    expect(result.pointCount).toBe(3);
    expect(result.distanceKm).toBeGreaterThan(0.2);
    expect(result.distanceKm).toBeLessThan(0.5);
  });

  it('rejects empty or non-gpx files without inventing distance', () => {
    expect(distanceKmFromGpx('').ok).toBe(false);
    expect(distanceKmFromGpx('<html>not gpx</html>').ok).toBe(false);
    expect(distanceKmFromGpx('<gpx><trkpt lat="7" lon="125"></trkpt></gpx>').ok).toBe(false);
  });
});

describe('migrations', () => {
  it('enables RLS on every public table', () => {
    const sql = readFileSync(join(root, 'supabase/migrations/0001_schema.sql'), 'utf8');
    const tables = [...sql.matchAll(/create table public\.(\w+)/g)].map((match) => match[1]);
    expect(tables.length).toBeGreaterThanOrEqual(18);
    for (const table of tables) {
      expect(sql).toMatch(new RegExp(`alter table public\\.${table} enable row level security`));
    }
    const extra = readFileSync(join(root, 'supabase/migrations/0005_light_features.sql'), 'utf8');
    for (const table of ['saved_events', 'gallery_items']) {
      expect(extra).toMatch(new RegExp(`alter table public\\.${table} enable row level security`));
    }
  });

  it('does not embed a service-role secret in the client', () => {
    const files = walk(join(root, 'src')).concat(walk(join(root, 'app')));
    for (const file of files) {
      const source = readFileSync(file, 'utf8');
      expect(source).not.toMatch(/SUPABASE_SERVICE_ROLE/);
      expect(source).not.toMatch(/eyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{10,}/);
    }
  });
  it('lets only a community owner or steward change roles, even for non-members', () => {
    const sql = readFileSync(join(root, 'supabase/migrations/0011_role_check_fix.sql'), 'utf8');
    expect(sql).toMatch(/coalesce\(v_actor, ''\) <> 'owner'/);
  });

  it('prices checkout on the server and keeps simulated payments switched off by default', () => {
    const source = readFileSync(join(root, 'supabase/functions/checkout/index.ts'), 'utf8');
    expect(source).not.toMatch(/body\.subtotal/);
    expect(source).toMatch(/ALLOW_SIMULATED_PAYMENTS"\) !== "true"/);
  });
});

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return walk(path);
    return path.endsWith('.ts') || path.endsWith('.tsx') ? [path] : [];
  });
}

describe('readability and link previews', () => {
  const ui = walk(join(root, 'src')).concat(walk(join(root, 'app'))).filter((file) => file.endsWith('.tsx'));

  it('keeps every text size at 12px or larger', () => {
    for (const file of ui) {
      const source = readFileSync(file, 'utf8');
      expect(source, file).not.toMatch(/\btext\((?:[0-9]|1[01])(?:\.\d+)?[,)]/);
      expect(source, file).not.toMatch(/fontSize:\s*(?:[0-9]|1[01])(?:\.\d+)?\b/);
    }
  });

  it('takes interface colors from the theme instead of one-off hex values', () => {
    for (const file of ui) {
      if (file.endsWith(join('ui', 'theme.ts')) || file.endsWith('+html.tsx')) continue;
      const source = readFileSync(file, 'utf8').replace(/hex: '#[0-9A-Fa-f]{6}'/g, '');
      expect(source, file).not.toMatch(/'#[0-9A-Fa-f]{6}'/);
    }
  });

  it('gives shared links a full preview image address', () => {
    const html = readFileSync(join(root, 'public/index.html'), 'utf8');
    expect(html).toMatch(/property="og:image" content="https:\/\//);
    expect(html).toMatch(/name="twitter:card" content="summary_large_image"/);
  });
});
