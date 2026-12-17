import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { createDemoApi, type DemoStorage } from '../src/data/demoStore';
import { buildDemo } from '../src/data/demoSeed';
import {
  canReadChat,
  chatAccessProblem,
  chatMessageProblem,
  dayLabel,
  filterChats,
  groupByDay,
  manilaDay,
  markRuns,
  previewLine,
  relativeTime,
  sortChats,
  timeLabel,
  totalUnread,
  unreadCount,
  validateChatMessage,
} from '../src/domain/chat';

function memory(): DemoStorage {
  const bag = new Map<string, string>();
  return {
    getItem: (key) => bag.get(key) ?? null,
    setItem: (key, value) => void bag.set(key, value),
    removeItem: (key) => void bag.delete(key),
  };
}

describe('chat message validation', () => {
  it('trims and accepts 1 to 1000 characters', () => {
    expect(validateChatMessage('  hi  ')).toEqual({ ok: true, body: 'hi' });
    expect(validateChatMessage('x'.repeat(1000)).ok).toBe(true);
    expect(chatMessageProblem('   ')).toBe('Write something first.');
    expect(chatMessageProblem('x'.repeat(1001))).toBe('Keep it under 1,000 characters. This one has 1,001.');
    expect(chatMessageProblem(` ${'x'.repeat(1000)} `)).toBeNull();
  });
});

describe('chat times in Manila', () => {
  // 15 Dec 2026, 10:00 in Manila (UTC+8).
  const now = new Date('2026-12-15T02:00:00Z');

  it('uses the Manila calendar day', () => {
    expect(manilaDay('2026-12-14T17:30:00Z')).toBe('2026-12-15');
    expect(manilaDay('2026-12-14T15:30:00Z')).toBe('2026-12-14');
  });

  it('labels days as Today, Yesterday or a short date', () => {
    expect(dayLabel('2026-12-14T16:05:00Z', now)).toBe('Today');
    expect(dayLabel('2026-12-14T10:00:00Z', now)).toBe('Yesterday');
    expect(dayLabel('2026-12-13T10:00:00Z', now)).toBe('Sun 13 Dec');
    expect(dayLabel('2025-12-14T10:00:00Z', now)).toBe('Sun 14 Dec 2025');
  });

  it('gives a short clock time', () => {
    expect(timeLabel('2026-12-15T10:05:00Z')).toBe('6:05 PM');
    expect(timeLabel('2026-12-14T16:30:00Z')).toBe('12:30 AM');
  });

  it('gives a compact relative time for the list', () => {
    expect(relativeTime('2026-12-15T01:59:40Z', now)).toBe('now');
    expect(relativeTime('2026-12-15T01:15:00Z', now)).toBe('45m');
    expect(relativeTime('2026-12-14T19:00:00Z', now)).toBe('7h');
    expect(relativeTime('2026-12-14T10:00:00Z', now)).toBe('Yesterday');
    expect(relativeTime('2026-12-12T10:00:00Z', now)).toBe('Sat');
    expect(relativeTime('2026-12-01T10:00:00Z', now)).toBe('1 Dec');
  });
});

describe('runs and day groups', () => {
  const now = new Date('2026-12-15T02:00:00Z');
  const messages = [
    { id: '1', senderId: 'a', createdAt: '2026-12-14T10:00:00Z' },
    { id: '2', senderId: 'a', createdAt: '2026-12-14T10:02:00Z' },
    { id: '3', senderId: 'b', createdAt: '2026-12-14T10:03:00Z' },
    { id: '4', senderId: 'b', createdAt: '2026-12-14T11:00:00Z' },
    { id: '5', senderId: 'b', createdAt: '2026-12-15T01:00:00Z' },
  ];

  it('starts a new run on a new sender, a long gap or a new day', () => {
    const runs = markRuns(messages);
    expect(runs.map((item) => item.firstOfRun)).toEqual([true, false, true, true, true]);
    expect(runs.map((item) => item.lastOfRun)).toEqual([false, true, true, true, true]);
  });

  it('groups by Manila day with labels', () => {
    const groups = groupByDay(messages, now);
    expect(groups.map((group) => group.label)).toEqual(['Yesterday', 'Today']);
    expect(groups[0]?.items).toHaveLength(4);
    expect(groups[1]?.items[0]?.firstOfRun).toBe(true);
  });

  it('counts unread messages from other people since the last read', () => {
    expect(unreadCount(messages, 'a', null)).toBe(3);
    expect(unreadCount(messages, 'a', '2026-12-14T10:30:00Z')).toBe(2);
    expect(unreadCount(messages, 'b', '2026-12-14T09:00:00Z')).toBe(2);
  });
});

describe('who may read a chat', () => {
  it('direct: the two participants, unless one blocked the other', () => {
    expect(canReadChat({ kind: 'direct', viewerId: 'a', participantIds: ['a', 'b'] })).toBe(true);
    expect(canReadChat({ kind: 'direct', viewerId: 'c', participantIds: ['a', 'b'] })).toBe(false);
    expect(chatAccessProblem({ kind: 'direct', viewerId: 'a', participantIds: ['a', 'b'], blockedWithOther: true })).toMatch(/off/);
  });

  it('session: the host and players who are going', () => {
    expect(canReadChat({ kind: 'event', viewerId: 'h', hostId: 'h', rsvpStatus: null })).toBe(true);
    expect(canReadChat({ kind: 'event', viewerId: 'p', hostId: 'h', rsvpStatus: 'going' })).toBe(true);
    expect(canReadChat({ kind: 'event', viewerId: 'p', hostId: 'h', rsvpStatus: 'waitlist' })).toBe(false);
    expect(canReadChat({ kind: 'event', viewerId: 'p', hostId: 'h', rsvpStatus: 'cancelled' })).toBe(false);
  });

  it('group: members of any role', () => {
    expect(canReadChat({ kind: 'group', viewerId: 'm', isMember: true })).toBe(true);
    expect(canReadChat({ kind: 'group', viewerId: 'm', isMember: false })).toBe(false);
    expect(canReadChat({ kind: 'group', viewerId: null, isMember: true })).toBe(false);
  });
});

describe('chat list helpers', () => {
  const chats = [
    { kind: 'direct' as const, title: 'Bea', lastActivityAt: '2026-12-14T10:00:00Z', unread: 2 },
    { kind: 'event' as const, title: 'Plaza 5K', lastActivityAt: '2026-12-15T10:00:00Z', unread: 1 },
    { kind: 'group' as const, title: 'Night Runs', lastActivityAt: '2026-12-13T10:00:00Z', unread: 0 },
  ];

  it('sorts newest first, filters by kind and adds up unread', () => {
    expect(sortChats(chats).map((chat) => chat.title)).toEqual(['Plaza 5K', 'Bea', 'Night Runs']);
    expect(filterChats(chats, 'event').map((chat) => chat.title)).toEqual(['Plaza 5K']);
    expect(filterChats(chats, 'all')).toHaveLength(3);
    expect(totalUnread(chats)).toBe(3);
  });

  it('writes a one-line preview', () => {
    const last = { body: 'See you\nat 6', senderId: 'b', senderName: 'Bea Ong', mine: false };
    expect(previewLine({ kind: 'group', lastMessage: last })).toBe('Bea: See you at 6');
    expect(previewLine({ kind: 'direct', lastMessage: last })).toBe('See you at 6');
    expect(previewLine({ kind: 'direct', lastMessage: { ...last, mine: true } })).toBe('You: See you at 6');
    expect(previewLine({ kind: 'event', lastMessage: null })).toMatch(/No messages yet/);
  });
});

describe('demo chat', () => {
  async function as(userId: string, storage = memory()) {
    const api = createDemoApi(storage);
    await api.resetDemo();
    await api.signInDemo(userId);
    return api;
  }

  it('shows Paolo unread chats of all three kinds, newest first', async () => {
    const api = await as('demo-paolo');
    const chats = await api.listChats();
    expect(chats.some((chat) => chat.unread > 0)).toBe(true);
    expect(new Set(chats.map((chat) => chat.kind))).toEqual(new Set(['direct', 'event', 'group']));
    const direct = chats.find((chat) => chat.kind === 'direct');
    expect(direct?.title).toBe('Maya Santos');
    expect(direct?.unread).toBe(2);
    const fiveK = chats.find((chat) => chat.refId === 'evt-5k');
    expect(fiveK?.id).toBe('chat-evt-5k');
    expect(fiveK?.memberCount).toBe(2);
    expect(chats.map((chat) => chat.lastActivityAt)).toEqual([...chats.map((chat) => chat.lastActivityAt)].sort().reverse());
  });

  it('lists session and group chats nobody has opened yet, and opens them lazily', async () => {
    const api = await as('demo-paolo');
    const chats = await api.listChats();
    const gym = chats.find((chat) => chat.kind === 'group' && chat.refId === 'com-gym');
    expect(gym?.id).toBeNull();
    const id = await api.openGroupChat('com-gym');
    expect(await api.openGroupChat('com-gym')).toBe(id);
    expect((await api.listChats()).find((chat) => chat.refId === 'com-gym')?.id).toBe(id);
  });

  it('a member can send, and the message comes back in order', async () => {
    const api = await as('demo-bea');
    const sent = await api.sendChatMessage('chat-com-tagum-run', '  On my way  ');
    expect(sent.body).toBe('On my way');
    expect(sent.mine).toBe(true);
    const messages = await api.listChatMessages('chat-com-tagum-run');
    expect(messages[messages.length - 1]?.id).toBe(sent.id);
    await expect(api.sendChatMessage('chat-com-tagum-run', '   ')).rejects.toThrow('Write something first.');
  });

  it('keeps non-participants out of every kind of chat', async () => {
    const api = await as('demo-kenji');
    await expect(api.listChatMessages('chat-evt-5k')).rejects.toThrow(/host and players who are going/);
    await expect(api.sendChatMessage('chat-evt-5k', 'hi')).rejects.toThrow(/host and players who are going/);
    await expect(api.openEventChat('evt-5k')).rejects.toThrow(/host and players who are going/);
    await expect(api.listChatMessages('chat-com-tagum-run')).rejects.toThrow(/Join the group/);
    await expect(api.openGroupChat('com-tagum-run')).rejects.toThrow(/Join the group/);
    await expect(api.listChatMessages('chat-direct-maya-paolo')).rejects.toThrow(/only for the two players/);
    expect(await api.getChat('chat-direct-maya-paolo')).toBeNull();
    expect((await api.listChats()).some((chat) => chat.id === 'chat-evt-5k' || chat.kind === 'direct')).toBe(false);
  });

  it('a waitlisted player cannot open the session chat', async () => {
    const api = await as('demo-paolo');
    await expect(api.openEventChat('evt-dink')).rejects.toThrow(/going/);
  });

  it('hides messages from people I blocked, or who blocked me, in session and group chats', async () => {
    const storage = memory();
    const paolo = await as('demo-paolo', storage);
    expect((await paolo.listChatMessages('chat-evt-5k')).some((message) => message.senderId === 'demo-bea')).toBe(true);
    await paolo.block('demo-bea');
    const afterBlock = await paolo.listChatMessages('chat-evt-5k');
    expect(afterBlock.some((message) => message.senderId === 'demo-bea')).toBe(false);
    expect(afterBlock.length).toBeGreaterThan(0);
    await paolo.signInDemo('demo-bea');
    const bea = await paolo.listChatMessages('chat-com-tagum-run');
    expect(bea.some((message) => message.senderId === 'demo-paolo')).toBe(false);
    expect(bea.some((message) => message.senderId === 'demo-amina')).toBe(true);
  });

  it('a block closes a direct chat for both people', async () => {
    const storage = memory();
    const api = await as('demo-maya', storage);
    await api.block('demo-paolo');
    expect((await api.listChats()).some((chat) => chat.kind === 'direct')).toBe(false);
    const thread = await api.getChat('chat-direct-maya-paolo');
    expect(thread?.blocked).toBe(true);
    expect(thread?.lastMessage).toBeNull();
    await expect(api.sendChatMessage('chat-direct-maya-paolo', 'hello')).rejects.toThrow(/off/);
    await api.signInDemo('demo-paolo');
    expect((await api.listChats()).some((chat) => chat.kind === 'direct')).toBe(false);
    await expect(api.sendChatMessage('chat-direct-maya-paolo', 'hello?')).rejects.toThrow(/off/);
  });

  it('marks a chat read', async () => {
    const api = await as('demo-paolo');
    await api.markChatRead('chat-evt-5k');
    expect((await api.listChats()).find((chat) => chat.id === 'chat-evt-5k')?.unread).toBe(0);
  });

  it('reporting a message reaches the moderation queue, and Hide hides it', async () => {
    const storage = memory();
    const api = await as('demo-bea', storage);
    const target = (await api.listChatMessages('chat-com-tagum-run')).find((message) => message.senderId === 'demo-joy')!;
    await api.report({ targetType: 'message', targetId: target.id, reason: 'spam', details: '' });
    await api.signInDemo('demo-paolo');
    const report = (await api.listReports()).find((item) => item.targetType === 'message');
    expect(report?.targetId).toBe(target.id);
    await api.resolveReport(report!.id, 'hide');
    expect((await api.listChatMessages('chat-com-tagum-run')).some((message) => message.id === target.id)).toBe(false);
  });

  it('older saved demo data without chats still loads, with the sample chats added', async () => {
    const storage = memory();
    const old = buildDemo() as unknown as Record<string, unknown>;
    delete old.chatThreads;
    delete old.chatMessages;
    delete old.chatReads;
    old.sessionUserId = 'demo-paolo';
    storage.setItem('mova.demo.v1', JSON.stringify(old));
    const api = createDemoApi(storage);
    expect((await api.getSession())?.id).toBe('demo-paolo');
    expect((await api.listChats()).some((chat) => chat.id === 'chat-evt-5k')).toBe(true);
  });

  it('has no way to start a direct chat from the app', () => {
    const source = readFileSync(join(import.meta.dirname, '..', 'src/data/api.ts'), 'utf8');
    expect(source).not.toMatch(/openDirectChat|startDirectChat|createDirectChat/);
  });
});
