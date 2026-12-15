// Pure helpers for in-app chat: validation, day grouping, runs, labels, unread counts and the read rule.
// Times are shown in Asia/Manila, where MOVA's players are.
import type { ChatKind, ChatSummary } from './types';

export const CHAT_MAX = 1000;
export const CHAT_ZONE = 'Asia/Manila';
/** How often an open conversation checks for new messages. */
export const CHAT_POLL_MS = 4000;
/** Reasons offered when reporting something, the same everywhere in the app. */
export const REPORT_REASONS = ['spam', 'harassment', 'safety', 'other'] as const;

/** Returns friendly error text, or null when the message can be sent. */
export function chatMessageProblem(body: string): string | null {
  const text = body.trim();
  if (text.length === 0) return 'Write something first.';
  if (text.length > CHAT_MAX) return `Keep it under 1,000 characters. This one has ${text.length.toLocaleString('en-US')}.`;
  return null;
}

/** Trims and checks a message. */
export function validateChatMessage(body: string): { ok: true; body: string } | { ok: false; error: string } {
  const problem = chatMessageProblem(body);
  return problem ? { ok: false, error: problem } : { ok: true, body: body.trim() };
}

function parts(iso: string | Date, options: Intl.DateTimeFormatOptions): Record<string, string> {
  const date = typeof iso === 'string' ? new Date(iso) : iso;
  const bag: Record<string, string> = {};
  for (const part of new Intl.DateTimeFormat('en-US', { timeZone: CHAT_ZONE, ...options }).formatToParts(date)) bag[part.type] = part.value;
  return bag;
}

/** The calendar day in Manila, as YYYY-MM-DD. */
export function manilaDay(iso: string | Date): string {
  const bag = parts(iso, { year: 'numeric', month: '2-digit', day: '2-digit' });
  return `${bag.year}-${bag.month}-${bag.day}`;
}

function dayNumber(key: string): number {
  const [year, month, day] = key.split('-').map(Number) as [number, number, number];
  return Math.round(Date.UTC(year, month - 1, day) / 86_400_000);
}

/** "Today", "Yesterday", "Mon 14 Dec", or "Mon 14 Dec 2025" for another year. */
export function dayLabel(iso: string, now: Date = new Date()): string {
  const key = manilaDay(iso);
  const today = manilaDay(now);
  const diff = dayNumber(today) - dayNumber(key);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Yesterday';
  const bag = parts(iso, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
  const label = `${bag.weekday} ${bag.day} ${bag.month}`;
  return key.slice(0, 4) === today.slice(0, 4) ? label : `${label} ${bag.year}`;
}

/** A short clock time like "6:05 PM". */
export function timeLabel(iso: string): string {
  const bag = parts(iso, { hour: 'numeric', minute: '2-digit', hour12: true });
  return `${bag.hour}:${bag.minute} ${bag.dayPeriod}`;
}

/** A compact time for the chat list: "now", "5m", "3h", "Yesterday", "Mon", "14 Dec". */
export function relativeTime(iso: string, now: Date = new Date()): string {
  const minutes = Math.floor((now.getTime() - new Date(iso).getTime()) / 60_000);
  if (minutes < 1) return 'now';
  if (minutes < 60) return `${minutes}m`;
  const days = dayNumber(manilaDay(now)) - dayNumber(manilaDay(iso));
  if (days <= 0) return `${Math.floor(minutes / 60)}h`;
  if (days === 1) return 'Yesterday';
  if (days < 7) return parts(iso, { weekday: 'short' }).weekday ?? '';
  const bag = parts(iso, { day: 'numeric', month: 'short' });
  return `${bag.day} ${bag.month}`;
}

export interface RunMarked<T> {
  message: T;
  /** First message of a run from one sender: show the name and avatar here. */
  firstOfRun: boolean;
  /** Last message of a run: give the bubble its tail and a little more space below. */
  lastOfRun: boolean;
}

/** Messages from one sender belong to one run while they follow each other on the same day, a few minutes apart. */
export function markRuns<T extends { senderId: string; createdAt: string }>(messages: T[], gapMinutes = 5): RunMarked<T>[] {
  const joins = (a: T | undefined, b: T | undefined) =>
    Boolean(
      a &&
        b &&
        a.senderId === b.senderId &&
        manilaDay(a.createdAt) === manilaDay(b.createdAt) &&
        Math.abs(new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()) <= gapMinutes * 60_000,
    );
  return messages.map((message, index) => ({
    message,
    firstOfRun: !joins(messages[index - 1], message),
    lastOfRun: !joins(message, messages[index + 1]),
  }));
}

export interface DayGroup<T> {
  key: string;
  label: string;
  items: RunMarked<T>[];
}

/** Splits messages (oldest first) into Manila days with labels, and marks runs inside each day. */
export function groupByDay<T extends { senderId: string; createdAt: string }>(messages: T[], now: Date = new Date()): DayGroup<T>[] {
  const groups: { key: string; label: string; messages: T[] }[] = [];
  for (const message of messages) {
    const key = manilaDay(message.createdAt);
    const last = groups[groups.length - 1];
    if (last && last.key === key) last.messages.push(message);
    else groups.push({ key, label: dayLabel(message.createdAt, now), messages: [message] });
  }
  return groups.map((group) => ({ key: group.key, label: group.label, items: markRuns(group.messages) }));
}

/** Messages from other people that arrived after I last read the thread. */
export function unreadCount(messages: { senderId: string; createdAt: string }[], viewerId: string, lastReadAt: string | null): number {
  const since = lastReadAt ? new Date(lastReadAt).getTime() : -Infinity;
  return messages.filter((message) => message.senderId !== viewerId && new Date(message.createdAt).getTime() > since).length;
}

export interface ChatAccessInput {
  kind: ChatKind;
  viewerId: string | null;
  /** Direct chats: the two people in it. */
  participantIds?: string[];
  /** Direct chats: true when either person blocked the other. */
  blockedWithOther?: boolean;
  /** Session chats. */
  hostId?: string | null;
  rsvpStatus?: 'going' | 'waitlist' | 'cancelled' | null;
  /** Group chats: any role counts. */
  isMember?: boolean;
}

/** Null when the viewer may read and post, otherwise a plain reason. */
export function chatAccessProblem(input: ChatAccessInput): string | null {
  if (!input.viewerId) return 'Sign in to open chats.';
  if (input.kind === 'direct') {
    if (!input.participantIds?.includes(input.viewerId)) return 'This chat is only for the two players in it.';
    if (input.blockedWithOther) return 'Chat is off between you and this player.';
    return null;
  }
  if (input.kind === 'event') {
    if (input.hostId === input.viewerId || input.rsvpStatus === 'going') return null;
    return 'Session chat is for the host and players who are going.';
  }
  return input.isMember ? null : 'Join the group to read and post in its chat.';
}

export function canReadChat(input: ChatAccessInput): boolean {
  return chatAccessProblem(input) === null;
}

export type ChatFilter = 'all' | ChatKind;

export const CHAT_FILTERS: { value: ChatFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'direct', label: 'Direct' },
  { value: 'event', label: 'Sessions' },
  { value: 'group', label: 'Groups' },
];

export function filterChats<T extends Pick<ChatSummary, 'kind'>>(chats: T[], filter: ChatFilter): T[] {
  return filter === 'all' ? chats : chats.filter((chat) => chat.kind === filter);
}

/** Newest activity first. Ties keep a stable order by title. */
export function sortChats<T extends Pick<ChatSummary, 'lastActivityAt' | 'title'>>(chats: T[]): T[] {
  return [...chats].sort((a, b) => b.lastActivityAt.localeCompare(a.lastActivityAt) || a.title.localeCompare(b.title));
}

export function totalUnread(chats: Pick<ChatSummary, 'unread'>[]): number {
  return chats.reduce((sum, chat) => sum + chat.unread, 0);
}

/** One line for the chat list: "You: ..." for mine, "Bea: ..." in a session or group, the text alone in a direct chat. */
export function previewLine(chat: Pick<ChatSummary, 'kind' | 'lastMessage'>): string {
  const last = chat.lastMessage;
  if (!last) return chat.kind === 'direct' ? 'Say hello.' : 'No messages yet. Say hi to the group.';
  const body = last.body.replace(/\s+/g, ' ').trim();
  if (last.mine) return `You: ${body}`;
  if (chat.kind === 'direct') return body;
  return `${last.senderName.split(' ')[0]}: ${body}`;
}
