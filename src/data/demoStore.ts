import { attendanceBoard, type AttendanceMark, type BoardPerson } from '../domain/rankings';
import { idempotencyKey, planPush } from '../domain/push';
import { applyRsvp, cancelRsvp, type RsvpRow } from '../domain/rsvp';
import { reserveTier } from '../domain/payments';
import { addCartLine, fulfillCart, type SaveProductInput } from '../domain/shop';
import {
  bookingProblem,
  courtProblem,
  daySlots,
  hoursLabel,
  isDay,
  slotKey,
  slotStart,
  type CourtBooking,
  type SaveCourtInput,
} from '../domain/courts';
import { isPlus, openPayment, quoteFor, sellTicket, settleDemoPayment } from './moneyDemo';
import { evaluateCheckIn } from '../domain/tokens';
import { chatAccessProblem, sortChats, unreadCount, validateChatMessage } from '../domain/chat';
import { validateEvent, validatePost, validateUsername } from '../domain/validate';
import { canSeePost, canSeeProfile, filterFeed, isBlocked } from '../domain/visibility';
import type {
  ChatMessage,
  ChatSummary,
  ChatThread,
  City,
  PartnerCard,
  PartnerInvite,
  PartnerPerson,
  PartnerSettings,
  Comment,
  Community,
  CommunityRole,
  CreateCommunityInput,
  CreateEventInput,
  CreatePostInput,
  EventItem,
  FeedFilter,
  Member,
  Note,
  Post,
  Profile,
  ProfilePatch,
  ReactionKind,
  Report,
  RsvpPerson,
  SignUpInput,
  Sport,
} from '../domain/types';
import { cleanSkills } from '../domain/skill';
import {
  cancelProblem,
  cleanPartnerSettings,
  distanceBand,
  distanceLabel,
  filterPartners,
  invitePartnerProblem,
  inviteState,
  isPair,
  pairKey,
  radarAngle,
  respondProblem,
  roundedAreaKm,
  sortPartners,
  type InviteRow,
  areaLockedMessage,
  areaLockedUntil,
  isAreaChange,
} from '../domain/partners';
import { MovaError, type MovaApi } from './api';
import { buildDemo, seedChats, seedPartners, type DemoChatThread, type DemoDb, type DemoAreaChange, type DemoPartnerSettings, type DemoPost } from './demoSeed';

export interface DemoStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

const STORAGE_KEY = 'mova.demo.v1';

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

export function createDemoApi(storage?: DemoStorage, onMutate?: () => void): MovaApi {
  let db = load(storage);

  function persist() {
    storage?.setItem(STORAGE_KEY, JSON.stringify(db));
    onMutate?.();
  }

  function session(): Profile {
    const profile = db.profiles.find((item) => item.id === db.sessionUserId && !item.deletedAt);
    if (!profile) throw new MovaError('Sign in to do that.');
    return profile;
  }

  function optionalSession(): Profile | null {
    return db.profiles.find((item) => item.id === db.sessionUserId && !item.deletedAt) ?? null;
  }

  function profileOrThrow(id: string): Profile {
    const profile = db.profiles.find((item) => item.id === id);
    if (!profile) throw new MovaError('That player is not here.');
    return profile;
  }

  function authorOf(profile: Profile): Post['author'] {
    return {
      id: profile.id,
      displayName: profile.displayName,
      username: profile.username,
      avatarColor: profile.avatarColor,
      isDemo: profile.isDemo,
      city: profile.city,
      avatarUrl: profile.avatarUrl,
    };
  }

  function blocks() {
    return db.blocks.map((block) => ({ blockerId: block.blockerId, blockedId: block.blockedId }));
  }

  function toVisible(profile: Profile) {
    return { id: profile.id, visibility: profile.visibility, deleted: Boolean(profile.deletedAt) };
  }

  function viewer() {
    const me = optionalSession();
    return {
      id: me?.id ?? null,
      followingIds: me ? db.follows.filter((row) => row.followerId === me.id).map((row) => row.followeeId) : [],
    };
  }

  function managesCommunity(userId: string, communityId: string | null): boolean {
    if (!communityId) return false;
    const member = db.members.find((row) => row.communityId === communityId && row.userId === userId);
    return member?.role === 'owner' || member?.role === 'moderator';
  }

  function canManageEvent(userId: string, eventId: string): boolean {
    const event = db.events.find((item) => item.id === eventId);
    if (!event) return false;
    const me = profileOrThrow(userId);
    if (me.isSteward || event.hostId === userId) return true;
    return managesCommunity(userId, event.communityId);
  }

  function decoratePost(post: DemoPost, me: Profile | null): Post | null {
    const author = db.profiles.find((item) => item.id === post.authorId);
    if (!author) return null;
    const reactions = db.reactions.filter((row) => row.postId === post.id);
    const mine = me ? reactions.find((row) => row.userId === me.id) : undefined;
    return {
      id: post.id,
      authorId: post.authorId,
      communityId: post.communityId,
      city: post.city,
      sport: post.sport,
      body: post.body,
      moderationStatus: post.moderationStatus,
      kind: post.kind ?? 'note',
      distanceKm: post.distanceKm ?? null,
      durationMinutes: post.durationMinutes ?? null,
      mapLat: post.mapLat ?? null,
      mapLng: post.mapLng ?? null,
      inviteAt: post.inviteAt ?? null,
      invitePlace: post.invitePlace ?? null,
      joinCount: db.postJoins.filter((row) => row.postId === post.id).length,
      joined: Boolean(me && db.postJoins.some((row) => row.postId === post.id && row.userId === me.id)),
      communityName: db.communities.find((item) => item.id === post.communityId)?.name ?? null,
      createdAt: post.createdAt,
      media: post.media.filter((item) => item.url),
      author: authorOf(author),
      commentCount: db.comments.filter((row) => row.postId === post.id).length,
      reactions: {
        cheer: reactions.filter((row) => row.kind === 'cheer').length,
        hype: reactions.filter((row) => row.kind === 'hype').length,
        respect: reactions.filter((row) => row.kind === 'respect').length,
        heart: reactions.filter((row) => row.kind === 'heart').length,
        clap: reactions.filter((row) => row.kind === 'clap').length,
        trophy: reactions.filter((row) => row.kind === 'trophy').length,
      },
      myReaction: mine?.kind ?? null,
    };
  }

  function decorateEvent(event: DemoDb['events'][number], me: Profile | null): EventItem {
    const host = profileOrThrow(event.hostId);
    const mine = me ? db.rsvps.find((row) => row.eventId === event.id && row.userId === me.id && row.status !== 'cancelled') : undefined;
    const checkedIn = Boolean(me && db.attendance.some((row) => row.eventId === event.id && row.userId === me.id));
    const community = db.communities.find((item) => item.id === event.communityId);
    return {
      ...event,
      coverUrl: event.coverUrl ?? null,
      skillLevel: event.skillLevel ?? 'all',
      format: event.format ?? 'social',
      pricePhp: event.pricePhp ?? null,
      pricingType: event.pricingType ?? (event.pricePhp ? 'per_person' : 'free'),
      durationMinutes: event.durationMinutes ?? null,
      host: authorOf(host),
      goingCount: db.rsvps.filter((row) => row.eventId === event.id && row.status === 'going').length,
      waitlistCount: db.rsvps.filter((row) => row.eventId === event.id && row.status === 'waitlist').length,
      myStatus: mine?.status ?? (checkedIn ? 'going' : null),
      myToken: mine?.status === 'going' ? mine.token : null,
      communityName: community?.name ?? null,
      saved: Boolean(me && db.saves.some((row) => row.userId === me.id && row.eventId === event.id)),
    };
  }

  function notify(userId: string, type: string, title: string, body: string, key: string) {
    if (db.notifications.some((item) => item.idempotencyKey === key)) return;
    db.notifications.unshift({
      id: `ntf-${db.nonce}`,
      userId,
      type,
      title,
      body,
      readAt: null,
      createdAt: new Date().toISOString(),
      idempotencyKey: key,
    });
  }

  function ownerSession(): Profile {
    const me = session();
    if (me.accountType !== 'court_owner') throw new MovaError('Court tools are for court owner accounts.');
    return me;
  }

  function decorateBooking(row: DemoDb['venueBookings'][number]): CourtBooking {
    const venue = db.venues.find((item) => item.id === row.venueId);
    const booker = db.profiles.find((item) => item.id === row.userId);
    const payment = db.payments.find((item) => item.id === row.paymentId);
    return {
      id: row.id,
      venueId: row.venueId,
      venueName: venue?.name ?? 'Court',
      userId: row.userId,
      userName: booker?.displayName ?? 'Player',
      day: row.day,
      hour: row.hour,
      hours: row.hours,
      status: row.status,
      totalPhp: payment?.total ?? (venue ? venue.pricePerHour * row.hours : 0),
    };
  }

  function rsvpStatusOf(eventId: string, userId: string) {
    return db.rsvps.find((row) => row.eventId === eventId && row.userId === userId)?.status ?? null;
  }

  function chatProblem(thread: DemoChatThread, me: Profile | null): string | null {
    if (thread.kind === 'direct') {
      const other = thread.participantIds.find((id) => id !== me?.id) ?? '';
      return chatAccessProblem({
        kind: 'direct',
        viewerId: me?.id ?? null,
        participantIds: thread.participantIds,
        blockedWithOther: Boolean(me && isBlocked(blocks(), me.id, other)),
      });
    }
    if (thread.kind === 'event') {
      const event = db.events.find((item) => item.id === thread.eventId);
      return chatAccessProblem({
        kind: 'event',
        viewerId: me?.id ?? null,
        hostId: event?.hostId ?? null,
        rsvpStatus: me && event ? rsvpStatusOf(event.id, me.id) : null,
      });
    }
    return chatAccessProblem({
      kind: 'group',
      viewerId: me?.id ?? null,
      isMember: Boolean(me && db.members.some((row) => row.communityId === thread.communityId && row.userId === me.id)),
    });
  }

  function chatThreadOrThrow(threadId: string): DemoChatThread {
    const thread = db.chatThreads.find((item) => item.id === threadId);
    if (!thread) throw new MovaError('That chat is gone.');
    return thread;
  }

  /** Visible to me: not hidden by a moderator, and nobody blocked either way. */
  function visibleChatMessages(threadId: string, me: Profile) {
    return db.chatMessages
      .filter((row) => row.threadId === threadId && !row.hidden && !isBlocked(blocks(), me.id, row.senderId))
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id));
  }

  function decorateChatMessage(row: DemoDb['chatMessages'][number], me: Profile): ChatMessage {
    const sender = db.profiles.find((item) => item.id === row.senderId);
    return {
      id: row.id,
      threadId: row.threadId,
      senderId: row.senderId,
      body: row.body,
      createdAt: row.createdAt,
      mine: row.senderId === me.id,
      sender: sender
        ? authorOf(sender)
        : { id: row.senderId, displayName: 'Player', username: 'player', avatarColor: '#A8E60F', isDemo: true, city: 'tagum' },
    };
  }

  function chatSummary(
    me: Profile,
    input: { thread: DemoChatThread | null; kind: DemoChatThread['kind']; refId: string | null; title: string; sport: Sport | null; other: Profile | null; memberCount: number; createdAt: string },
  ): ChatSummary {
    const messages = input.thread ? visibleChatMessages(input.thread.id, me) : [];
    const last = messages[messages.length - 1];
    const read = input.thread ? db.chatReads.find((row) => row.threadId === input.thread!.id && row.userId === me.id) : undefined;
    return {
      id: input.thread?.id ?? null,
      kind: input.kind,
      refId: input.refId,
      title: input.title,
      sport: input.sport,
      other: input.other ? authorOf(input.other) : null,
      lastMessage: last
        ? {
            body: last.body,
            senderId: last.senderId,
            senderName: db.profiles.find((item) => item.id === last.senderId)?.displayName ?? 'Player',
            mine: last.senderId === me.id,
          }
        : null,
      lastActivityAt: last?.createdAt ?? input.thread?.createdAt ?? input.createdAt,
      unread: unreadCount(messages, me.id, read?.lastReadAt ?? null),
      memberCount: input.memberCount,
    };
  }

  function eventChatMembers(eventId: string, hostId: string): number {
    const ids = new Set([hostId]);
    db.rsvps.filter((row) => row.eventId === eventId && row.status === 'going').forEach((row) => ids.add(row.userId));
    return ids.size;
  }

  function summarizeThread(thread: DemoChatThread, me: Profile): ChatSummary | null {
    if (thread.kind === 'direct') {
      const other = db.profiles.find((item) => item.id === thread.participantIds.find((id) => id !== me.id));
      if (!other) return null;
      return chatSummary(me, { thread, kind: 'direct', refId: null, title: other.displayName, sport: null, other, memberCount: 2, createdAt: thread.createdAt });
    }
    if (thread.kind === 'event') {
      const event = db.events.find((item) => item.id === thread.eventId);
      if (!event) return null;
      return chatSummary(me, {
        thread,
        kind: 'event',
        refId: event.id,
        title: event.title,
        sport: event.sport,
        other: null,
        memberCount: eventChatMembers(event.id, event.hostId),
        createdAt: event.createdAt,
      });
    }
    const community = db.communities.find((item) => item.id === thread.communityId);
    if (!community) return null;
    return chatSummary(me, {
      thread,
      kind: 'group',
      refId: community.id,
      title: community.name,
      sport: community.sport,
      other: null,
      memberCount: db.members.filter((row) => row.communityId === community.id).length,
      createdAt: community.createdAt,
    });
  }

  function threadForChat(thread: DemoChatThread, me: Profile): ChatThread | null {
    const summary = summarizeThread(thread, me);
    if (!summary) return null;
    const blocked = thread.kind === 'direct' && Boolean(summary.other && isBlocked(blocks(), me.id, summary.other.id));
    if (blocked) return { ...summary, id: thread.id, lastMessage: null, unread: 0, blocked: true };
    return { ...summary, id: thread.id, blocked: false };
  }


  // Partner matching -------------------------------------------------------

  function areaLogOf(userId: string): DemoAreaChange[] {
    return db.partnerAreaLog.filter((row) => row.userId === userId);
  }

  function partnerSettingsOf(userId: string): DemoPartnerSettings | undefined {
    return db.partnerSettings.find((row) => row.userId === userId);
  }

  function invitePair(a: string, b: string): InviteRow | undefined {
    return db.partnerInvites.find((row) => isPair(row, a, b));
  }

  /** Others can find this player: a live, non-private profile that is looking and has an area. */
  function discoverable(userId: string): { profile: Profile; settings: DemoPartnerSettings } | null {
    const profile = db.profiles.find((item) => item.id === userId);
    const settings = partnerSettingsOf(userId);
    if (!profile || profile.deletedAt || profile.visibility === 'private') return null;
    if (!settings?.looking || !settings.area) return null;
    return { profile, settings };
  }

  /** Public fields only. Built field by field so an area or coordinates can never slip through. */
  function partnerPerson(profile: Profile, settings: DemoPartnerSettings): PartnerPerson {
    return {
      id: profile.id,
      displayName: profile.displayName,
      username: profile.username,
      avatarColor: profile.avatarColor,
      avatarUrl: profile.avatarUrl,
      city: settings.city,
      sports: [...settings.sports],
      skills: { ...profile.skills },
      note: settings.note,
    };
  }

  function directThreadFor(a: string, b: string): DemoChatThread | undefined {
    return db.chatThreads.find(
      (thread) => thread.kind === 'direct' && thread.participantIds.length === 2 && thread.participantIds.includes(a) && thread.participantIds.includes(b),
    );
  }

  /** The pair's direct chat, made the first time they match. */
  function ensureDirectChat(a: string, b: string): string {
    const existing = directThreadFor(a, b);
    if (existing) return existing.id;
    db.nonce += 1;
    const [first, second] = pairKey(a, b).split(':') as [string, string];
    const thread: DemoChatThread = { id: `chat-${db.nonce}`, kind: 'direct', eventId: null, communityId: null, participantIds: [first, second], createdAt: new Date().toISOString() };
    db.chatThreads.push(thread);
    return thread.id;
  }

  const api: MovaApi = {
    mode: 'demo',
    async getSession() {
      return optionalSession();
    },
    async signIn(email, password) {
      const account = db.accounts.find((item) => item.email.toLowerCase() === email.trim().toLowerCase());
      if (!account || account.password !== password) throw new MovaError('Those demo details do not match.');
      const profile = profileOrThrow(account.userId);
      if (profile.deletedAt) throw new MovaError('That demo account was deleted on this device. Reset demo data to restore the sample.');
      db.sessionUserId = profile.id;
      persist();
      return profile;
    },
    async signUp(input: SignUpInput) {
      const usernameError = validateUsername(input.username.trim().toLowerCase());
      if (usernameError) throw new MovaError(usernameError);
      if (input.password.length < 6) throw new MovaError('Use at least 6 characters.');
      if (input.displayName.trim().length < 2) throw new MovaError('Add the name people should see.');
      const username = input.username.trim().toLowerCase();
      const email = input.email.trim().toLowerCase();
      if (db.profiles.some((item) => item.username === username)) throw new MovaError('That username is taken.');
      if (db.accounts.some((item) => item.email === email)) throw new MovaError('That email already has an account.');
      db.nonce += 1;
      const profile: Profile = {
        id: `user-${db.nonce}`,
        username,
        displayName: input.displayName.trim(),
        bio: '',
        city: input.city,
        sports: [],
        avatarColor: '#A8E60F',
        avatarUrl: null,
        coverUrl: null,
        homeLat: null,
        homeLng: null,
        createdAt: new Date().toISOString(),
        visibility: 'public',
        showCity: true,
        allowMessages: true,
        pushOptIn: false,
        expoPushToken: null,
        isDemo: false,
        isSteward: false,
        accountType: input.accountType === 'court_owner' ? 'court_owner' : 'player',
        deletedAt: null,
        skills: {},
      };
      if (profile.accountType === 'court_owner') profile.bio = 'Court owner on MOVA.';
      db.profiles.push(profile);
      db.accounts.push({ email, password: input.password, userId: profile.id });
      db.sessionUserId = profile.id;
      persist();
      return profile;
    },
    async signInDemo(userId) {
      const profile = profileOrThrow(userId);
      if (profile.deletedAt) throw new MovaError('That sample player was deleted. Reset demo data.');
      db.sessionUserId = profile.id;
      persist();
      return profile;
    },
    async signOut() {
      db.sessionUserId = null;
      persist();
    },
    async deleteAccount() {
      const me = session();
      me.deletedAt = new Date().toISOString();
      db.sessionUserId = null;
      db.partnerSettings = db.partnerSettings.filter((row) => row.userId !== me.id);
      db.partnerAreaLog = db.partnerAreaLog.filter((row) => row.userId !== me.id);
      db.partnerInvites = db.partnerInvites.filter((row) => row.status !== 'pending' || (row.fromId !== me.id && row.toId !== me.id));
      db.posts.forEach((post) => {
        if (post.authorId === me.id) post.moderationStatus = 'hidden';
      });
      persist();
    },
    async resetDemo() {
      storage?.removeItem(STORAGE_KEY);
      db = buildDemo();
      persist();
    },
    async updateProfile(patch: ProfilePatch) {
      const me = session();
      if (patch.username) {
        const username = patch.username.trim().toLowerCase();
        const usernameError = validateUsername(username);
        if (usernameError) throw new MovaError(usernameError);
        if (db.profiles.some((item) => item.username === username && item.id !== me.id)) {
          throw new MovaError('That username is taken.');
        }
        me.username = username;
      }
      if (patch.displayName !== undefined) me.displayName = patch.displayName.trim();
      if (patch.bio !== undefined) me.bio = patch.bio.trim();
      if (patch.city) me.city = patch.city;
      if (patch.sports) me.sports = patch.sports;
      if (patch.visibility) me.visibility = patch.visibility;
      if (patch.showCity !== undefined) me.showCity = patch.showCity;
      if (patch.allowMessages !== undefined) me.allowMessages = patch.allowMessages;
      if (patch.pushOptIn !== undefined) me.pushOptIn = patch.pushOptIn;
      if (patch.expoPushToken !== undefined) me.expoPushToken = patch.expoPushToken;
      if (patch.avatarUrl !== undefined) me.avatarUrl = patch.avatarUrl;
      if (patch.coverUrl !== undefined) me.coverUrl = patch.coverUrl;
      if (patch.homeLat !== undefined) me.homeLat = patch.homeLat;
      if (patch.homeLng !== undefined) me.homeLng = patch.homeLng;
      if (patch.skills !== undefined) me.skills = cleanSkills(patch.skills);
      persist();
      return me;
    },
    async getProfile(id) {
      const profile = db.profiles.find((item) => item.id === id);
      if (!profile) return null;
      const me = optionalSession();
      if (!canSeeProfile(viewer(), toVisible(profile), blocks()) && me?.id !== profile.id) return null;
      return profile;
    },
    async listPeople() {
      return db.profiles.filter((profile) => canSeeProfile(viewer(), toVisible(profile), blocks()));
    },
    async listPosts(filter: FeedFilter) {
      const me = optionalSession();
      const visible = db.posts.filter((post) => {
        const author = db.profiles.find((item) => item.id === post.authorId);
        if (!author) return false;
        return filterFeed(
          viewer(),
          [{ ...post, author: toVisible(author) }],
          blocks(),
          filter,
        ).length > 0;
      });
      return visible
        .map((post) => decoratePost(post, me))
        .filter((post): post is Post => Boolean(post))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    },
    async listPostsByAuthor(authorId) {
      const me = optionalSession();
      return db.posts
        .filter((post) => post.authorId === authorId)
        .filter((post) => {
          const author = db.profiles.find((item) => item.id === post.authorId);
          if (!author) return false;
          return canSeePost(viewer(), post, toVisible(author), blocks(), {
            viewerCanModerate: me?.id === authorId,
          });
        })
        .map((post) => decoratePost(post, me))
        .filter((post): post is Post => Boolean(post))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    },
    async getPost(id) {
      const post = db.posts.find((item) => item.id === id);
      if (!post) return null;
      const author = db.profiles.find((item) => item.id === post.authorId);
      if (!author) return null;
      const me = optionalSession();
      const moderate = Boolean(me && (me.isSteward || managesCommunity(me.id, post.communityId)));
      if (!canSeePost(viewer(), post, toVisible(author), blocks(), { viewerCanModerate: moderate })) return null;
      return decoratePost(post, me);
    },
    async createPost(input: CreatePostInput) {
      const me = session();
      const error = validatePost(input);
      if (error) throw new MovaError(error);
      if (input.communityId) {
        const member = db.members.find((row) => row.communityId === input.communityId && row.userId === me.id);
        if (!member) throw new MovaError('Join the community before posting there.');
      }
      db.nonce += 1;
      const post: DemoPost = {
        id: `post-${db.nonce}`,
        authorId: me.id,
        communityId: input.communityId,
        city: input.city,
        sport: input.sport,
        body: input.body.trim(),
        moderationStatus: 'visible',
        createdAt: new Date().toISOString(),
        media: input.mediaUrl ? [{ id: `media-${db.nonce}`, url: input.mediaUrl }] : [],
        kind: input.kind ?? 'note',
        distanceKm: input.distanceKm ?? null,
        durationMinutes: input.durationMinutes ?? null,
        mapLat: input.mapLat ?? null,
        mapLng: input.mapLng ?? null,
        inviteAt: input.kind === 'invite' ? input.inviteAt ?? null : null,
        invitePlace: input.kind === 'invite' ? input.invitePlace?.trim() ?? null : null,
      };
      db.posts.unshift(post);
      persist();
      return decoratePost(post, me)!;
    },
    async toggleJoinPost(postId) {
      const me = session();
      const post = db.posts.find((item) => item.id === postId);
      if (!post || post.moderationStatus !== 'visible' || post.kind !== 'invite') throw new MovaError('That invite is not available.');
      if (post.authorId === me.id) throw new MovaError('This is your invite. People who join will show up here.');
      if (isBlocked(blocks(), me.id, post.authorId)) throw new MovaError('That invite is not available.');
      const index = db.postJoins.findIndex((row) => row.postId === postId && row.userId === me.id);
      if (index >= 0) {
        db.postJoins.splice(index, 1);
        persist();
        return false;
      }
      if (post.inviteAt && new Date(post.inviteAt).getTime() < Date.now()) throw new MovaError('That meetup time has passed.');
      db.postJoins.push({ postId, userId: me.id });
      db.nonce += 1;
      notify(post.authorId, 'invite', `${me.displayName} is joining you`, post.body.slice(0, 90), `invite:${postId}:${me.id}`);
      persist();
      return true;
    },
    async listPostJoiners(postId) {
      const post = db.posts.find((item) => item.id === postId);
      if (!post) return [];
      return db.postJoins
        .filter((row) => row.postId === postId)
        .map((row) => db.profiles.find((item) => item.id === row.userId && !item.deletedAt))
        .filter((profile): profile is Profile => Boolean(profile))
        .filter((profile) => !isBlocked(blocks(), optionalSession()?.id ?? '', profile.id))
        .map(authorOf);
    },
    async react(postId, kind: ReactionKind) {
      const me = session();
      const post = db.posts.find((item) => item.id === postId);
      if (!post || post.moderationStatus !== 'visible') throw new MovaError('That post is not available.');
      const index = db.reactions.findIndex((row) => row.postId === postId && row.userId === me.id);
      if (index >= 0 && db.reactions[index]?.kind === kind) db.reactions.splice(index, 1);
      else if (index >= 0 && db.reactions[index]) db.reactions[index]!.kind = kind;
      else db.reactions.push({ postId, userId: me.id, kind });
      persist();
    },
    async listComments(postId) {
      return db.comments
        .filter((row) => row.postId === postId)
        .filter((row) => {
          const author = db.profiles.find((item) => item.id === row.authorId);
          if (!author) return false;
          return canSeeProfile(viewer(), toVisible(author), blocks());
        })
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
        .map((row) => {
          const author = profileOrThrow(row.authorId);
          const comment: Comment = { ...row, author: authorOf(author) };
          return comment;
        });
    },
    async comment(postId, body) {
      const me = session();
      const text = body.trim();
      if (text.length < 1 || text.length > 1000) throw new MovaError('Comments need text, under 1,000 characters.');
      const post = await api.getPost(postId);
      if (!post || post.moderationStatus === 'hidden') throw new MovaError('That post is not available.');
      db.nonce += 1;
      db.comments.push({
        id: `cmt-${db.nonce}`,
        postId,
        authorId: me.id,
        body: text,
        createdAt: new Date().toISOString(),
      });
      if (post.authorId !== me.id) {
        notify(post.authorId, 'comment', 'New comment', `${me.displayName} commented on your post.`, idempotencyKey('comment', `cmt-${db.nonce}`, post.authorId));
      }
      persist();
    },
    async listCommunities(filter) {
      const me = optionalSession();
      return db.communities
        .filter((item) => filter.city === 'all' || item.city === filter.city)
        .filter((item) => filter.sport === 'all' || item.sport === filter.sport)
        .map((item) => decorateCommunity(item, me))
        .sort((a, b) => a.name.localeCompare(b.name));
    },
    async getCommunity(id) {
      const item = db.communities.find((community) => community.id === id);
      if (!item) return null;
      return decorateCommunity(item, optionalSession());
    },
    async listMembers(communityId) {
      return db.members
        .filter((row) => row.communityId === communityId)
        .map((row) => {
          const profile = profileOrThrow(row.userId);
          const member: Member = { userId: row.userId, role: row.role, profile: authorOf(profile) };
          return member;
        })
        .filter((member) => {
          const profile = profileOrThrow(member.userId);
          return !profile.deletedAt;
        })
        .sort((a, b) => roleRank(a.role) - roleRank(b.role) || a.profile.displayName.localeCompare(b.profile.displayName));
    },
    async createCommunity(input: CreateCommunityInput) {
      const me = session();
      if (input.name.trim().length < 3) throw new MovaError('Name the community.');
      if (input.description.trim().length < 8) throw new MovaError('Say what people do together.');
      db.nonce += 1;
      const community = {
        id: `com-${db.nonce}`,
        name: input.name.trim(),
        city: input.city,
        sport: input.sport,
        description: input.description.trim(),
        createdBy: me.id,
        createdAt: new Date().toISOString(),
      };
      db.communities.push(community);
      db.members.push({ communityId: community.id, userId: me.id, role: 'owner' });
      persist();
      return decorateCommunity(community, me);
    },
    async joinCommunity(id) {
      const me = session();
      if (!db.communities.some((item) => item.id === id)) throw new MovaError('That community is gone.');
      if (db.members.some((row) => row.communityId === id && row.userId === me.id)) return;
      db.members.push({ communityId: id, userId: me.id, role: 'member' });
      persist();
    },
    async leaveCommunity(id) {
      const me = session();
      const mine = db.members.find((row) => row.communityId === id && row.userId === me.id);
      if (!mine) return;
      if (mine.role === 'owner') {
        const owners = db.members.filter((row) => row.communityId === id && row.role === 'owner');
        if (owners.length < 2) throw new MovaError('Name another owner before you leave.');
      }
      db.members = db.members.filter((row) => !(row.communityId === id && row.userId === me.id));
      persist();
    },
    async setMemberRole(communityId, userId, role) {
      const me = session();
      const mine = db.members.find((row) => row.communityId === communityId && row.userId === me.id);
      if (mine?.role !== 'owner' && !me.isSteward) throw new MovaError('Only an owner can change roles.');
      const target = db.members.find((row) => row.communityId === communityId && row.userId === userId);
      if (!target) throw new MovaError('That person is not a member.');
      const owners = db.members.filter((row) => row.communityId === communityId && row.role === 'owner');
      if (target.role === 'owner' && owners.length < 2 && (role === 'remove' || role !== 'owner')) {
        throw new MovaError('The community needs an owner.');
      }
      if (role === 'remove') {
        db.members = db.members.filter((row) => !(row.communityId === communityId && row.userId === userId));
      } else {
        target.role = role;
      }
      persist();
    },
    async listEvents(filter) {
      const me = optionalSession();
      const now = Date.now();
      return db.events
        .filter((event) => filter.city === 'all' || event.city === filter.city)
        .filter((event) => filter.sport === 'all' || event.sport === filter.sport)
        .filter((event) => {
          const upcoming = new Date(event.startsAt).getTime() >= now - 2 * 60 * 60 * 1000;
          return filter.when === 'upcoming' ? upcoming : !upcoming;
        })
        .map((event) => decorateEvent(event, me))
        .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
    },
    async getEvent(id) {
      const event = db.events.find((item) => item.id === id);
      if (!event) return null;
      return decorateEvent(event, optionalSession());
    },
    async listRsvps(eventId) {
      const me = optionalSession();
      const manage = Boolean(me && canManageEvent(me.id, eventId));
      return db.rsvps
        .filter((row) => row.eventId === eventId && row.status !== 'cancelled')
        .filter((row) => row.status === 'going' || manage || row.userId === me?.id)
        .map((row) => {
          const profile = profileOrThrow(row.userId);
          const person: RsvpPerson = {
            userId: row.userId,
            displayName: profile.displayName,
            username: profile.username,
            status: row.status === 'waitlist' ? 'waitlist' : 'going',
            waitlistPosition: row.waitlistPosition,
            checkedIn: db.attendance.some((item) => item.eventId === eventId && item.userId === row.userId),
          };
          return person;
        })
        .sort((a, b) => (a.waitlistPosition ?? 0) - (b.waitlistPosition ?? 0) || a.displayName.localeCompare(b.displayName));
    },
    async createEvent(input: CreateEventInput) {
      const me = session();
      const error = validateEvent(input);
      if (error) throw new MovaError(error);
      if (input.communityId && !db.members.some((row) => row.communityId === input.communityId && row.userId === me.id)) {
        throw new MovaError('Join the community before hosting there.');
      }
      db.nonce += 1;
      const event = {
        id: `evt-${db.nonce}`,
        communityId: input.communityId,
        hostId: me.id,
        title: input.title.trim(),
        sport: input.sport,
        city: input.city,
        description: input.description.trim(),
        startsAt: input.startsAt,
        timezone: input.timezone,
        locationName: input.locationName.trim(),
        address: input.address.trim(),
        lat: input.lat,
        lng: input.lng,
        capacity: input.capacity,
        createdAt: new Date().toISOString(),
        coverUrl: input.coverUrl ?? null,
        skillLevel: input.skillLevel ?? 'all',
        format: input.format ?? 'social',
        pricePhp: input.pricePhp ?? null,
        pricingType: input.pricingType ?? 'free',
        durationMinutes: input.durationMinutes ?? null,
      };
      db.events.push(event);
      persist();
      return decorateEvent(event, me);
    },
    async rsvp(eventId) {
      const me = session();
      const event = db.events.find((item) => item.id === eventId);
      if (!event) throw new MovaError('That session is gone.');
      db.nonce += 1;
      const outcome = applyRsvp(db.rsvps, { id: event.id, capacity: event.capacity }, me.id, new Date().toISOString(), `n${db.nonce}`);
      db.rsvps = outcome.rows;
      if (outcome.row.status === 'waitlist' && isPlus(db, me.id)) {
        const mine = db.rsvps.find((row) => row.eventId === eventId && row.userId === me.id);
        if (mine) mine.priority = true;
      }
      if (outcome.row.status === 'waitlist') {
        notify(
          me.id,
          'waitlist',
          'You are on the waitlist',
          `${event.title} is full. You are ${ordinal(outcome.row.waitlistPosition ?? 1)} on the waitlist.`,
          idempotencyKey('waitlist', event.id, me.id),
        );
      }
      persist();
      return { status: outcome.row.status === 'waitlist' ? 'waitlist' : 'going' };
    },
    async cancelRsvp(eventId) {
      const me = session();
      const event = db.events.find((item) => item.id === eventId);
      if (!event) throw new MovaError('That session is gone.');
      db.nonce += 1;
      const outcome = cancelRsvp(db.rsvps, eventId, me.id, new Date().toISOString(), `n${db.nonce}`);
      db.rsvps = outcome.rows;
      const paid = db.payments.find((item) => item.kind === 'session' && item.refId === eventId && item.userId === me.id && item.status === 'paid');
      if (paid) {
        paid.status = 'refunded';
        paid.providerEventIds.push(`demo-refund:${paid.id}`);
      }
      if (outcome.promoted) {
        const name = profileOrThrow(outcome.promoted.userId).displayName;
        notify(
          outcome.promoted.userId,
          'promoted',
          'A spot opened',
          `${name.split(' ')[0]}, you are going to ${event.title}.`,
          idempotencyKey('promoted', event.id, outcome.promoted.userId),
        );
      }
      persist();
    },
    async checkIn(eventId, token) {
      const me = session();
      const row = db.rsvps.find((item) => item.token === token.trim() && item.eventId === eventId);
      const result = evaluateCheckIn({
        token,
        storedToken: row?.token ?? null,
        status: row?.status ?? null,
        alreadyCheckedIn: Boolean(row && db.attendance.some((item) => item.eventId === eventId && item.userId === row.userId)),
        actorCanManage: canManageEvent(me.id, eventId),
      });
      if (!result.ok) throw new MovaError(result.error);
      if (!row) throw new MovaError('This code does not match a current RSVP.');
      if (!result.already) {
        db.attendance.push({
          eventId,
          userId: row.userId,
          checkedInAt: new Date().toISOString(),
          checkedInBy: me.id,
        });
        persist();
      }
      return { already: result.already, name: profileOrThrow(row.userId).displayName };
    },
    async markAttended(eventId, userId) {
      const row = db.rsvps.find((item) => item.eventId === eventId && item.userId === userId && item.status === 'going');
      if (!row?.token) throw new MovaError('That player is not marked going.');
      return api.checkIn(eventId, row.token);
    },
    async board(sport: Sport, city: City) {
      const marks: AttendanceMark[] = db.attendance.map((row) => {
        const event = db.events.find((item) => item.id === row.eventId);
        return {
          userId: row.userId,
          sport: event?.sport ?? sport,
          city: event?.city ?? city,
          eventId: row.eventId,
          checkedIn: true,
        };
      });
      const people: BoardPerson[] = db.profiles.map((profile) => ({
        userId: profile.id,
        displayName: profile.displayName,
        username: profile.username,
        visibility: profile.visibility,
        deleted: Boolean(profile.deletedAt),
        demo: profile.isDemo,
      }));
      return attendanceBoard(marks, people, sport, city).rows;
    },
    async listNotifications() {
      const me = session();
      return db.notifications
        .filter((item) => item.userId === me.id)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    },
    async markAllNotificationsRead() {
      const me = session();
      const now = new Date().toISOString();
      db.notifications.forEach((item) => {
        if (item.userId === me.id && !item.readAt) item.readAt = now;
      });
      db.notes.forEach((item) => {
        if (item.recipientId === me.id && !item.readAt) item.readAt = now;
      });
      persist();
    },
    async sendTestNotification() {
      const me = session();
      const key = idempotencyKey('test', new Date().toISOString().slice(0, 16), me.id);
      const decision = planPush({
        optIn: me.pushOptIn,
        token: me.expoPushToken,
        delivery: db.notifications.some((item) => item.idempotencyKey === key) ? 'sent' : 'absent',
        title: 'MOVA test',
        replay: false,
      });
      notify(
        me.id,
        'test',
        'Test notification',
        'Saved in the app. Demo mode does not call Expo push.',
        key,
      );
      persist();
      return decision;
    },
    async listNotes() {
      const me = session();
      return db.notes
        .filter((note) => note.senderId === me.id || note.recipientId === me.id)
        .filter((note) => !isBlocked(blocks(), note.senderId, note.recipientId))
        .map((note) => {
          const mapped: Note = {
            ...note,
            senderName: profileOrThrow(note.senderId).displayName,
            recipientName: profileOrThrow(note.recipientId).displayName,
          };
          return mapped;
        })
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    },
    async sendNote(toUserId, body) {
      const me = session();
      const text = body.trim();
      if (text.length < 1 || text.length > 1000) throw new MovaError('Write a short note, under 1,000 characters.');
      if (toUserId === me.id) throw new MovaError('You cannot note yourself.');
      const target = await api.getProfile(toUserId);
      if (!target) throw new MovaError('That player is not available.');
      if (!target.allowMessages) throw new MovaError('They are not taking notes right now.');
      if (isBlocked(blocks(), me.id, toUserId)) throw new MovaError('Notes are off between you and this player.');
      db.nonce += 1;
      db.notes.unshift({
        id: `note-${db.nonce}`,
        senderId: me.id,
        recipientId: toUserId,
        body: text,
        readAt: null,
        createdAt: new Date().toISOString(),
      });
      notify(toUserId, 'note', 'New note', `${me.displayName} sent you a note.`, idempotencyKey('note', `note-${db.nonce}`, toUserId));
      persist();
    },
    async listChats() {
      const me = session();
      const out: ChatSummary[] = [];
      for (const thread of db.chatThreads) {
        if (thread.kind !== 'direct' || !thread.participantIds.includes(me.id)) continue;
        if (chatProblem(thread, me)) continue;
        const summary = summarizeThread(thread, me);
        if (summary) out.push(summary);
      }
      const since = Date.now() - 24 * 60 * 60 * 1000;
      for (const event of db.events) {
        if (new Date(event.startsAt).getTime() < since) continue;
        if (event.hostId !== me.id && rsvpStatusOf(event.id, me.id) !== 'going') continue;
        const thread = db.chatThreads.find((item) => item.kind === 'event' && item.eventId === event.id) ?? null;
        out.push(
          thread
            ? summarizeThread(thread, me)!
            : chatSummary(me, {
                thread: null,
                kind: 'event',
                refId: event.id,
                title: event.title,
                sport: event.sport,
                other: null,
                memberCount: eventChatMembers(event.id, event.hostId),
                createdAt: event.createdAt,
              }),
        );
      }
      for (const row of db.members.filter((item) => item.userId === me.id)) {
        const community = db.communities.find((item) => item.id === row.communityId);
        if (!community) continue;
        const thread = db.chatThreads.find((item) => item.kind === 'group' && item.communityId === community.id) ?? null;
        out.push(
          thread
            ? summarizeThread(thread, me)!
            : chatSummary(me, {
                thread: null,
                kind: 'group',
                refId: community.id,
                title: community.name,
                sport: community.sport,
                other: null,
                memberCount: db.members.filter((item) => item.communityId === community.id).length,
                createdAt: community.createdAt,
              }),
        );
      }
      return sortChats(out);
    },
    async getChat(threadId) {
      const me = session();
      const thread = db.chatThreads.find((item) => item.id === threadId);
      if (!thread) return null;
      if (thread.kind === 'direct') {
        if (!thread.participantIds.includes(me.id)) return null;
      } else if (chatProblem(thread, me)) {
        return null;
      }
      return threadForChat(thread, me);
    },
    async listChatMessages(threadId) {
      const me = session();
      const thread = chatThreadOrThrow(threadId);
      const problem = chatProblem(thread, me);
      if (problem) throw new MovaError(problem);
      return visibleChatMessages(thread.id, me).map((row) => decorateChatMessage(row, me));
    },
    async sendChatMessage(threadId, body) {
      const me = session();
      const checked = validateChatMessage(body);
      if (!checked.ok) throw new MovaError(checked.error);
      const thread = chatThreadOrThrow(threadId);
      const problem = chatProblem(thread, me);
      if (problem) throw new MovaError(problem);
      db.nonce += 1;
      const now = new Date().toISOString();
      const row = { id: `msg-${db.nonce}`, threadId, senderId: me.id, body: checked.body, hidden: false, createdAt: now };
      db.chatMessages.push(row);
      setChatRead(threadId, me.id, now);
      persist();
      return decorateChatMessage(row, me);
    },
    async markChatRead(threadId) {
      const me = session();
      const thread = db.chatThreads.find((item) => item.id === threadId);
      if (!thread || chatProblem(thread, me)) return;
      const messages = visibleChatMessages(threadId, me);
      const read = db.chatReads.find((row) => row.threadId === threadId && row.userId === me.id);
      // Only write when something changes, so an open chat does not keep refreshing every screen.
      if (read && unreadCount(messages, me.id, read.lastReadAt) === 0) return;
      const latest = messages[messages.length - 1]?.createdAt;
      const now = new Date().toISOString();
      setChatRead(threadId, me.id, latest && latest > now ? latest : now);
      persist();
    },
    async openEventChat(eventId) {
      const me = session();
      const event = db.events.find((item) => item.id === eventId);
      if (!event) throw new MovaError('That session is gone.');
      const problem = chatAccessProblem({ kind: 'event', viewerId: me.id, hostId: event.hostId, rsvpStatus: rsvpStatusOf(event.id, me.id) });
      if (problem) throw new MovaError(problem);
      const existing = db.chatThreads.find((item) => item.kind === 'event' && item.eventId === eventId);
      if (existing) return existing.id;
      db.nonce += 1;
      const thread: DemoChatThread = { id: `chat-${db.nonce}`, kind: 'event', eventId, communityId: null, participantIds: [], createdAt: new Date().toISOString() };
      db.chatThreads.push(thread);
      persist();
      return thread.id;
    },
    async openGroupChat(communityId) {
      const me = session();
      if (!db.communities.some((item) => item.id === communityId)) throw new MovaError('That community is gone.');
      const isMember = db.members.some((row) => row.communityId === communityId && row.userId === me.id);
      const problem = chatAccessProblem({ kind: 'group', viewerId: me.id, isMember });
      if (problem) throw new MovaError(problem);
      const existing = db.chatThreads.find((item) => item.kind === 'group' && item.communityId === communityId);
      if (existing) return existing.id;
      db.nonce += 1;
      const thread: DemoChatThread = { id: `chat-${db.nonce}`, kind: 'group', eventId: null, communityId, participantIds: [], createdAt: new Date().toISOString() };
      db.chatThreads.push(thread);
      persist();
      return thread.id;
    },
    async getPartnerSettings(): Promise<PartnerSettings> {
      const me = session();
      const row = partnerSettingsOf(me.id);
      const locked = areaLockedUntil(areaLogOf(me.id), new Date());
      const areaLocked = locked ? locked.toISOString() : null;
      if (!row) return { looking: false, city: me.city, area: null, sports: [...me.sports], note: '', updatedAt: null, areaLockedUntil: areaLocked };
      return { looking: row.looking, city: row.city, area: row.area, sports: [...row.sports], note: row.note, updatedAt: row.updatedAt, areaLockedUntil: areaLocked };
    },
    async savePartnerSettings(input) {
      const me = session();
      const checked = cleanPartnerSettings(input);
      if (!checked.ok) throw new MovaError(checked.error);
      const now = new Date();
      const log = areaLogOf(me.id);
      // The last area I picked, even if I cleared it since, so clearing and re-picking still counts.
      const lastArea = log.length ? log[log.length - 1]!.area : partnerSettingsOf(me.id)?.area ?? null;
      if (isAreaChange(lastArea, checked.value.area)) {
        const locked = areaLockedUntil(log, now);
        if (locked) throw new MovaError(areaLockedMessage(locked));
        db.partnerAreaLog.push({ userId: me.id, area: checked.value.area!, changedAt: now.toISOString() });
      }
      const updatedAt = now.toISOString();
      const next: DemoPartnerSettings = { userId: me.id, ...checked.value, updatedAt };
      const index = db.partnerSettings.findIndex((row) => row.userId === me.id);
      if (index === -1) db.partnerSettings.push(next);
      else db.partnerSettings[index] = next;
      persist();
      return api.getPartnerSettings();
    },
    async listPartners(filter) {
      const me = session();
      // You only see others while they can see you (looking, with an area, profile not private).
      const mine = discoverable(me.id)?.settings;
      if (!mine?.area) return [];
      const cards: PartnerCard[] = [];
      for (const settings of db.partnerSettings) {
        if (settings.userId === me.id) continue;
        const found = discoverable(settings.userId);
        if (!found || isBlocked(blocks(), me.id, settings.userId)) continue;
        const km = roundedAreaKm(mine.area, found.settings.area);
        if (km == null) continue;
        cards.push({
          ...partnerPerson(found.profile, found.settings),
          km,
          distanceLabel: distanceLabel(km),
          band: distanceBand(km),
          angle: radarAngle(me.id, settings.userId),
          invite: inviteState(invitePair(me.id, settings.userId), me.id),
        });
      }
      return sortPartners(filterPartners(cards, filter, me.skills));
    },
    async listPartnerInvites() {
      const me = session();
      const mine = partnerSettingsOf(me.id);
      const out: PartnerInvite[] = [];
      for (const row of db.partnerInvites) {
        if (row.status !== 'pending' || row.toId !== me.id) continue;
        const found = discoverable(row.fromId);
        if (!found || isBlocked(blocks(), me.id, row.fromId)) continue;
        const km = roundedAreaKm(mine?.area, found.settings.area);
        out.push({ person: partnerPerson(found.profile, found.settings), distanceLabel: km == null ? null : distanceLabel(km), createdAt: row.createdAt });
      }
      return out.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    },
    async invitePartner(userId) {
      const me = session();
      const target = discoverable(userId);
      const existing = invitePair(me.id, userId);
      const problem = invitePartnerProblem({
        viewerId: me.id,
        targetId: userId,
        viewerLooking: Boolean(discoverable(me.id)),
        targetLooking: Boolean(target),
        targetHidden: !db.profiles.some((item) => item.id === userId && !item.deletedAt && item.visibility !== 'private'),
        blocked: isBlocked(blocks(), me.id, userId),
        row: existing,
      });
      if (problem) throw new MovaError(problem);
      const row: InviteRow = { fromId: me.id, toId: userId, status: 'pending', createdAt: new Date().toISOString(), respondedAt: null };
      if (existing) Object.assign(existing, row);
      else db.partnerInvites.push(row);
      notify(userId, 'partner', `${me.displayName} wants to play`, 'Open Find partners to accept or decline.', `partner-invite:${me.id}:${userId}:${row.createdAt}`);
      persist();
    },
    async respondPartnerInvite(userId, accept) {
      const me = session();
      const row = invitePair(me.id, userId);
      const problem = respondProblem({
        viewerId: me.id,
        row,
        blocked: isBlocked(blocks(), me.id, userId),
        // Saying no is always fine; saying yes needs the other player to still be around and looking.
        senderAvailable: accept ? Boolean(discoverable(userId)) : true,
      });
      if (problem || !row) throw new MovaError(problem ?? 'That invite is no longer open.');
      row.status = accept ? 'accepted' : 'declined';
      row.respondedAt = new Date().toISOString();
      if (!accept) {
        persist();
        return null;
      }
      const threadId = ensureDirectChat(me.id, userId);
      notify(userId, 'partner', `You matched with ${me.displayName}`, 'Say hello in your new chat.', `partner-match:${pairKey(me.id, userId)}:${row.respondedAt}`);
      persist();
      return threadId;
    },
    async cancelPartnerInvite(userId) {
      const me = session();
      const row = invitePair(me.id, userId);
      const problem = cancelProblem({ viewerId: me.id, row });
      if (problem) throw new MovaError(problem);
      db.partnerInvites = db.partnerInvites.filter((item) => item !== row);
      persist();
    },
    async getDirectChatWith(userId) {
      const me = session();
      const thread = directThreadFor(me.id, userId);
      if (!thread || chatProblem(thread, me)) return null;
      return thread.id;
    },
    async follow(userId) {
      const me = session();
      if (userId === me.id) throw new MovaError('You cannot follow yourself.');
      const target = await api.getProfile(userId);
      if (!target) throw new MovaError('That player is not available.');
      if (isBlocked(blocks(), me.id, userId)) throw new MovaError('Follow is off because one of you blocked the other.');
      if (!db.follows.some((row) => row.followerId === me.id && row.followeeId === userId)) {
        db.follows.push({ followerId: me.id, followeeId: userId });
        persist();
      }
    },
    async unfollow(userId) {
      const me = session();
      db.follows = db.follows.filter((row) => !(row.followerId === me.id && row.followeeId === userId));
      persist();
    },
    async isFollowing(userId) {
      const me = optionalSession();
      if (!me) return false;
      return db.follows.some((row) => row.followerId === me.id && row.followeeId === userId);
    },
    async followerCount(userId) {
      return {
        followers: db.follows.filter((row) => row.followeeId === userId).length,
        following: db.follows.filter((row) => row.followerId === userId).length,
      };
    },
    async report(input) {
      const me = session();
      if (input.reason.trim().length < 2) throw new MovaError('Pick a reason.');
      db.nonce += 1;
      const report: Report = {
        id: `rpt-${db.nonce}`,
        reporterId: me.id,
        targetType: input.targetType,
        targetId: input.targetId,
        reason: input.reason.trim(),
        details: input.details.trim(),
        status: 'open',
        createdAt: new Date().toISOString(),
        reporterName: me.displayName,
      };
      db.reports.unshift(report);
      persist();
    },
    async block(userId) {
      const me = session();
      if (userId === me.id) throw new MovaError('You cannot block yourself.');
      if (!db.blocks.some((row) => row.blockerId === me.id && row.blockedId === userId)) {
        db.blocks.push({ blockerId: me.id, blockedId: userId });
      }
      // A block cancels any open partner invite between the two, either way.
      db.partnerInvites = db.partnerInvites.filter((row) => !(row.status === 'pending' && isPair(row, me.id, userId)));
      db.follows = db.follows.filter(
        (row) =>
          !((row.followerId === me.id && row.followeeId === userId) || (row.followerId === userId && row.followeeId === me.id)),
      );
      persist();
    },
    async unblock(userId) {
      const me = session();
      db.blocks = db.blocks.filter((row) => !(row.blockerId === me.id && row.blockedId === userId));
      persist();
    },
    async listBlocks() {
      const me = session();
      return db.blocks
        .filter((row) => row.blockerId === me.id)
        .map((row) => profileOrThrow(row.blockedId));
    },
    async listReports() {
      const me = session();
      return db.reports.filter((report) => {
        if (me.isSteward || report.reporterId === me.id) return true;
        if (report.targetType === 'post') {
          const post = db.posts.find((item) => item.id === report.targetId);
          return Boolean(post && managesCommunity(me.id, post.communityId));
        }
        if (report.targetType === 'event') {
          return canManageEvent(me.id, report.targetId);
        }
        if (report.targetType === 'community') return managesCommunity(me.id, report.targetId);
        if (report.targetType === 'message') return managesChatMessage(me, report.targetId);
        return false;
      });
    },
    async resolveReport(id, action) {
      const me = session();
      const report = db.reports.find((item) => item.id === id);
      if (!report) throw new MovaError('That report is gone.');
      if (!canAct(me, report)) throw new MovaError('You cannot resolve this report.');
      report.status = action === 'hide' ? 'hidden' : 'dismissed';
      if (action === 'hide' && report.targetType === 'post') {
        const post = db.posts.find((item) => item.id === report.targetId);
        if (post) post.moderationStatus = 'hidden';
      }
      if (action === 'hide' && report.targetType === 'message') {
        const message = db.chatMessages.find((item) => item.id === report.targetId);
        if (message) message.hidden = true;
      }
      if (action === 'hide' && report.targetType === 'comment') {
        db.comments = db.comments.filter((item) => item.id !== report.targetId);
      }
      persist();
    },
    async canModerate() {
      const me = optionalSession();
      if (!me) return false;
      if (me.isSteward) return true;
      return db.members.some((row) => row.userId === me.id && (row.role === 'owner' || row.role === 'moderator'));
    },
    async toggleSave(eventId) {
      const me = session();
      if (!db.events.some((item) => item.id === eventId)) throw new MovaError('That session is gone.');
      const index = db.saves.findIndex((row) => row.userId === me.id && row.eventId === eventId);
      if (index >= 0) db.saves.splice(index, 1);
      else db.saves.push({ userId: me.id, eventId });
      persist();
      return index < 0;
    },
    async listGallery() {
      return db.gallery
        .map((item) => ({
          ...item,
          ownerName: db.profiles.find((profile) => profile.id === item.ownerId)?.displayName ?? 'Player',
        }))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    },
    async addGalleryItem(input) {
      const me = session();
      if (!input.url) throw new MovaError('Choose a photo first.');
      db.nonce += 1;
      const item = {
        id: `gal-${db.nonce}`,
        ownerId: me.id,
        eventId: input.eventId,
        url: input.url,
        caption: input.caption.trim() || 'Session photo',
        category: input.category.trim() || 'Session',
        createdAt: new Date().toISOString(),
      };
      db.gallery.unshift(item);
      persist();
      return { ...item, ownerName: me.displayName };
    },
    async removeGalleryItem(id) {
      const me = session();
      const item = db.gallery.find((row) => row.id === id);
      if (!item) return;
      if (item.ownerId !== me.id && !me.isSteward) throw new MovaError('You can only remove your own photos.');
      db.gallery = db.gallery.filter((row) => row.id !== id);
      persist();
    },
    async setEventCover(eventId, url) {
      const me = session();
      const event = db.events.find((item) => item.id === eventId);
      if (!event) throw new MovaError('That session is gone.');
      const role = event.communityId
        ? db.members.find((row) => row.communityId === event.communityId && row.userId === me.id)?.role ?? null
        : null;
      if (!me.isSteward && event.hostId !== me.id && role !== 'owner' && role !== 'moderator') {
        throw new MovaError('Only the host or a moderator can change this cover.');
      }
      event.coverUrl = url;
      persist();
    },
    async setCommunityBanner(communityId, url) {
      const me = session();
      const community = db.communities.find((item) => item.id === communityId);
      if (!community) throw new MovaError('That community is gone.');
      const role = db.members.find((row) => row.communityId === communityId && row.userId === me.id)?.role ?? null;
      if (!me.isSteward && role !== 'owner' && role !== 'moderator') {
        throw new MovaError('Only an owner or moderator can change the banner.');
      }
      community.bannerUrl = url;
      persist();
    },
    async listVenues() {
      return [...db.venues].sort((a, b) => Number(b.featured) - Number(a.featured) || a.name.localeCompare(b.name));
    },
    async setVenueCover(venueId, url) {
      const me = session();
      const venue = db.venues.find((item) => item.id === venueId);
      if (!venue) throw new MovaError('That venue is gone.');
      if (!me.isSteward && venue.ownerId !== me.id) throw new MovaError('Only the court owner or a steward can replace this photo.');
      venue.coverUrl = url ?? venue.coverUrl;
      persist();
    },
    async venueSlots(venueId, day) {
      const venue = db.venues.find((item) => item.id === venueId);
      if (!venue) throw new MovaError('That court is gone.');
      if (!isDay(day)) throw new MovaError('Pick a day.');
      return daySlots(venue, db.venueBookings.filter((row) => row.venueId === venueId), day, new Date());
    },
    async listMyBookings() {
      const me = session();
      return db.venueBookings.filter((row) => row.userId === me.id).map(decorateBooking).sort(byWhen);
    },
    async listOwnerBookings() {
      const me = ownerSession();
      const mine = new Set(db.venues.filter((venue) => venue.ownerId === me.id).map((venue) => venue.id));
      return db.venueBookings.filter((row) => mine.has(row.venueId)).map(decorateBooking).sort(byWhen);
    },
    async saveVenue(input: SaveCourtInput) {
      const me = ownerSession();
      const problem = courtProblem(input);
      if (problem) throw new MovaError(problem);
      const fields = {
        name: input.name.trim(),
        city: input.city,
        sports: [...input.sports],
        address: input.address.trim(),
        blurb: input.blurb.trim(),
        pricePerHour: input.pricingType === 'free' ? 0 : Math.round(input.pricePerHour),
        pricingType: input.pricingType,
        openHour: input.openHour,
        closeHour: input.closeHour,
        hours: hoursLabel(input.openHour, input.closeHour),
      };
      if (input.id) {
        const venue = db.venues.find((item) => item.id === input.id);
        if (!venue || venue.ownerId !== me.id) throw new MovaError('You can only edit your own courts.');
        Object.assign(venue, fields);
        persist();
        return venue;
      }
      db.nonce += 1;
      const venue = {
        id: `ven-${db.nonce}`,
        ...fields,
        coverUrl: '',
        featured: false,
        ownerId: me.id,
        closedSlots: [] as string[],
      };
      db.venues.push(venue);
      persist();
      return venue;
    },
    async setSlotClosed(venueId, day, hour, closed) {
      const me = ownerSession();
      const venue = db.venues.find((item) => item.id === venueId);
      if (!venue || venue.ownerId !== me.id) throw new MovaError('You can only change your own courts.');
      if (!isDay(day) || hour < venue.openHour || hour >= venue.closeHour) throw new MovaError('That time is outside the court hours.');
      const key = slotKey(day, hour);
      const slot = daySlots(venue, db.venueBookings.filter((row) => row.venueId === venueId), day, new Date()).find((item) => item.hour === hour);
      if (closed && slot?.state === 'booked') throw new MovaError('That hour is booked. Cancel the booking first.');
      venue.closedSlots = venue.closedSlots.filter((item) => item !== key);
      if (closed) venue.closedSlots.push(key);
      persist();
    },
    async cancelBooking(bookingId) {
      const me = session();
      const booking = db.venueBookings.find((item) => item.id === bookingId);
      const venue = db.venues.find((item) => item.id === booking?.venueId);
      if (!booking || !venue) throw new MovaError('That booking is gone.');
      const isOwner = venue.ownerId === me.id;
      if (!isOwner && booking.userId !== me.id) throw new MovaError('That booking is not yours to cancel.');
      if (booking.status === 'cancelled') return;
      booking.status = 'cancelled';
      const payment = db.payments.find((item) => item.id === booking.paymentId);
      if (payment && payment.status === 'paid') payment.status = 'refunded';
      db.nonce += 1;
      const label = `${venue.name.replace('[DEMO] ', '')}, ${booking.day} at ${daySlotLabel(booking.hour)}`;
      if (isOwner && booking.userId !== me.id) {
        notify(booking.userId, 'booking', 'Your court booking was cancelled', `${label}. The simulated payment was marked refunded.`, `booking-cancel:${booking.id}`);
      } else if (venue.ownerId) {
        notify(venue.ownerId, 'booking', 'A booking was cancelled', `${me.displayName} cancelled ${label}.`, `booking-cancel:${booking.id}`);
      }
      persist();
    },
    async listRaces() {
      return db.races.map((race) => ({ ...race, tiers: db.tiers.filter((tier) => tier.raceId === race.id) }));
    },
    async listCart() {
      const me = session();
      return db.cart.filter((line) => line.userId === me.id);
    },
    async addToCart(productId, size, color) {
      const me = session();
      const product = db.shopProducts.find((item) => item.id === productId);
      if (!product) throw new MovaError('That product is gone.');
      const mine = db.cart.filter((line) => line.userId === me.id);
      const result = addCartLine(mine, product, { userId: me.id, productId, size, color });
      if (!result.ok) throw new MovaError(result.error);
      db.cart = db.cart.filter((line) => line.userId !== me.id).concat(result.lines);
      persist();
    },
    async listProducts() {
      return db.shopProducts;
    },
    async getShop() {
      return db.shop;
    },
    async saveShop(patch) {
      const me = session();
      if (!me.isSteward) throw new MovaError('Only an admin can edit the shop.');
      db.shop = { ...db.shop, ...patch, categories: patch.categories ?? db.shop.categories };
      persist();
      return db.shop;
    },
    async setCategoryImage(categoryId, url) {
      const me = session();
      if (!me.isSteward) throw new MovaError('Only an admin can edit a category photo.');
      const category = db.shop.categories.find((item) => item.id === categoryId);
      if (!category) throw new MovaError('That category is gone.');
      category.imageUrl = url;
      persist();
    },
    async saveProduct(input: SaveProductInput) {
      const me = session();
      if (!me.isSteward) throw new MovaError('Only an admin can add products.');
      const colors = input.colors.length ? input.colors : [{ name: 'Black', hex: '#141414', imageUrl: null, stock: Object.fromEntries(input.sizes.map((size) => [size, 0])) }];
      if (input.id) {
        const current = db.shopProducts.find((item) => item.id === input.id);
        if (!current) throw new MovaError('That product is gone.');
        current.type = input.type;
        current.name = input.name.trim();
        current.category = input.category;
        current.pricePhp = input.pricePhp;
        current.sizes = input.sizes;
        current.colors = colors.map((color) => {
          const previous = current.colors.find((item) => item.name === color.name);
          return { ...color, imageUrl: color.imageUrl ?? previous?.imageUrl ?? null };
        });
        current.isNew = input.isNew;
        persist();
        return current;
      }
      db.nonce += 1;
      const created = { id: `prod-${db.nonce}`, type: input.type, name: input.name.trim(), category: input.category, pricePhp: input.pricePhp, sizes: input.sizes, colors, isNew: input.isNew };
      db.shopProducts.push(created);
      persist();
      return created;
    },
    async deleteProduct(id: string) {
      const me = session();
      if (!me.isSteward) throw new MovaError('Only an admin can delete products.');
      db.shopProducts = db.shopProducts.filter((item) => item.id !== id);
      persist();
    },
    async plusStatus() {
      const me = optionalSession();
      return { active: Boolean(me && isPlus(db, me.id)), monthlyPhp: 99, code: me && isPlus(db, me.id) ? 'MOVAPLUS10' : null };
    },
    async startCheckout(input: { kind: 'session' | 'venue' | 'ticket' | 'plus' | 'merch'; refId: string; quantity?: number; slot?: { day: string; hour: number } | null }) {
      const me = session();
      if (input.kind === 'venue') {
        const venue = db.venues.find((item) => item.id === input.refId);
        if (!venue) throw new MovaError('That court is gone.');
        if (!input.slot) throw new MovaError('Pick a day and a start time first.');
        const problem = bookingProblem(
          venue,
          db.venueBookings.filter((row) => row.venueId === venue.id),
          { day: input.slot.day, hour: input.slot.hour, hours: slotHours(venue, input.quantity) },
          new Date(),
        );
        if (problem) throw new MovaError(problem);
      }
      if (input.kind === 'ticket') {
        const tier = db.tiers.find((item) => item.id === input.refId);
        if (!tier) throw new MovaError('That ticket tier is gone.');
        const reserved = reserveTier(tier.sold, tier.capacity, input.quantity ?? 1);
        if (!reserved.ok) throw new MovaError(reserved.error);
      }
      const payment = openPayment(db, me.id, input);
      persist();
      return payment;
    },
    async payDemo(paymentId: string, channel: 'gcash' | 'maya') {
      const me = session();
      const pending = db.payments.find((item) => item.id === paymentId && item.userId === me.id);
      if (pending?.kind === 'venue' && pending.status !== 'paid') {
        const venue = db.venues.find((item) => item.id === pending.refId);
        if (!venue || !pending.slot) throw new MovaError('That booking has no time slot. Start again from the court page.');
        const problem = bookingProblem(
          venue,
          db.venueBookings.filter((row) => row.venueId === venue.id),
          { day: pending.slot.day, hour: pending.slot.hour, hours: slotHours(venue, pending.quantity) },
          new Date(),
        );
        if (problem) throw new MovaError(problem);
      }
      if (pending?.kind === 'merch' && pending.status !== 'paid') {
        const check = fulfillCart(db.shopProducts, db.cart.filter((line) => line.userId === me.id));
        if (!check.ok) throw new MovaError(check.error);
      }
      const result = settleDemoPayment(db, me.id, paymentId, channel, (payment) => {
        if (payment.kind === 'session') {
          db.nonce += 1;
          const event = db.events.find((item) => item.id === payment.refId);
          if (!event) return;
          const outcome = applyRsvp(db.rsvps, { id: event.id, capacity: event.capacity }, me.id, new Date().toISOString(), `n${db.nonce}`);
          db.rsvps = outcome.rows;
          if (outcome.row.status === 'waitlist' && isPlus(db, me.id)) {
            const mine = db.rsvps.find((row) => row.eventId === event.id && row.userId === me.id);
            if (mine) mine.priority = true;
          }
        } else if (payment.kind === 'venue') {
          const venue = db.venues.find((item) => item.id === payment.refId);
          if (!venue || !payment.slot) return;
          db.nonce += 1;
          const hours = slotHours(venue, payment.quantity);
          db.venueBookings.push({
            id: `book-${db.nonce}`,
            venueId: payment.refId,
            userId: me.id,
            hours,
            startsAt: slotStart(payment.slot.day, payment.slot.hour),
            day: payment.slot.day,
            hour: payment.slot.hour,
            paymentId: payment.id,
            status: 'confirmed',
          });
          if (venue.ownerId && venue.ownerId !== me.id) {
            notify(
              venue.ownerId,
              'booking',
              'New court booking',
              `${me.displayName} booked ${venue.name.replace('[DEMO] ', '')} on ${payment.slot.day} at ${daySlotLabel(payment.slot.hour)}.`,
              `booking:${payment.id}`,
            );
          }
        } else if (payment.kind === 'ticket') {
          sellTicket(db, me.id, payment.refId, 'M', payment.id, payment.quantity);
        } else if (payment.kind === 'plus') {
          const until = new Date();
          until.setDate(until.getDate() + 30);
          db.subscriptions = db.subscriptions.filter((item) => item.userId !== me.id);
          db.subscriptions.push({ userId: me.id, status: 'active', until: until.toISOString(), paymentId: payment.id });
        } else if (payment.kind === 'merch') {
          const held = db.cart.filter((line) => line.userId === me.id);
          const sold = fulfillCart(db.shopProducts, held);
          if (!sold.ok) throw new MovaError(sold.error);
          db.shopProducts = sold.products;
          const lines = sold.lines;
          db.nonce += 1;
          db.orders.unshift({
            id: `ord-${db.nonce}`,
            userId: me.id,
            status: 'Paid',
            total: payment.total,
            lines,
            createdAt: new Date().toISOString(),
            paymentId: payment.id,
          });
          db.cart = db.cart.filter((line) => line.userId !== me.id);
        }
      });
      persist();
      return result;
    },
    async listOrders() {
      const me = session();
      return db.orders.filter((order) => order.userId === me.id);
    },
    async advanceOrder(orderId: string) {
      const me = session();
      const order = db.orders.find((item) => item.id === orderId && item.userId === me.id);
      if (!order) throw new MovaError('That order is gone.');
      const next = { Paid: 'Packed', Packed: 'Shipped', Shipped: 'Pickup', Pickup: 'Pickup' } as const;
      order.status = next[order.status];
      persist();
      return order.status;
    },
    async quote(input: { kind: 'session' | 'venue' | 'ticket' | 'plus' | 'merch'; refId: string; quantity?: number }) {
      const me = session();
      return quoteFor(db, me.id, input);
    },
    async setProductImage(slug: string, url: string, color?: string) {
      const me = session();
      if (!me.isSteward) throw new MovaError('Only a steward can replace a product photo.');
      const product = db.shopProducts.find((item) => item.id === slug);
      const variant = product?.colors.find((item) => item.name === color) ?? product?.colors[0];
      if (variant) variant.imageUrl = url;
      db.productImages[color ? `${slug}:${color}` : slug] = url;
      persist();
    },
    async productImageOverride(slug: string) {
      return db.productImages[slug] ?? null;
    },
  };

  function decorateCommunity(item: DemoDb['communities'][number], me: Profile | null): Community {
    const mine = me ? db.members.find((row) => row.communityId === item.id && row.userId === me.id) : undefined;
    return {
      id: item.id,
      name: item.name,
      city: item.city,
      sport: item.sport,
      description: item.description,
      bannerUrl: item.bannerUrl ?? null,
      createdBy: item.createdBy,
      createdAt: item.createdAt,
      memberCount: db.members.filter((row) => row.communityId === item.id).length,
      myRole: mine?.role ?? null,
    };
  }

  function canAct(me: Profile, report: Report): boolean {
    if (me.isSteward) return true;
    if (report.targetType === 'post') {
      const post = db.posts.find((item) => item.id === report.targetId);
      return Boolean(post && managesCommunity(me.id, post.communityId));
    }
    if (report.targetType === 'message') return managesChatMessage(me, report.targetId);
    return false;
  }

  /** Group owners and moderators look after their group chat; whoever can manage a session looks after its chat. */
  function managesChatMessage(me: Profile, messageId: string): boolean {
    if (me.isSteward) return true;
    const message = db.chatMessages.find((item) => item.id === messageId);
    const thread = message ? db.chatThreads.find((item) => item.id === message.threadId) : undefined;
    if (!thread) return false;
    if (thread.kind === 'group') return managesCommunity(me.id, thread.communityId);
    if (thread.kind === 'event' && thread.eventId) return canManageEvent(me.id, thread.eventId);
    return false;
  }

  function setChatRead(threadId: string, userId: string, at: string) {
    const read = db.chatReads.find((row) => row.threadId === threadId && row.userId === userId);
    if (read) read.lastReadAt = at > read.lastReadAt ? at : read.lastReadAt;
    else db.chatReads.push({ threadId, userId, lastReadAt: at });
  }

  return api;
}

function load(storage?: DemoStorage): DemoDb {
  const raw = storage?.getItem(STORAGE_KEY);
  if (raw) {
    try {
      const parsed = JSON.parse(raw) as DemoDb;
      if (parsed.version === 7 && Array.isArray(parsed.postJoins) && Array.isArray(parsed.profiles) && parsed.shop && Array.isArray(parsed.shopProducts)) {
        // Saved before chat existed: add the sample chats so the feature has something to show.
        if (!Array.isArray(parsed.chatThreads)) Object.assign(parsed, seedChats(new Date()));
        if (!Array.isArray(parsed.chatMessages)) parsed.chatMessages = [];
        if (!Array.isArray(parsed.chatReads)) parsed.chatReads = [];
        // Saved before partner matching existed: add the sample partners so the feature has something to show.
        if (!Array.isArray(parsed.partnerSettings) || !Array.isArray(parsed.partnerInvites)) Object.assign(parsed, seedPartners(new Date()));
        if (!Array.isArray(parsed.partnerAreaLog)) parsed.partnerAreaLog = [];
        // Saved before skill levels existed: start everyone with none rather than break.
        for (const profile of parsed.profiles) profile.skills = cleanSkills(profile.skills);
        return parsed;
      }
    } catch {
      storage?.removeItem(STORAGE_KEY);
    }
  }
  return buildDemo();
}

function byWhen(a: CourtBooking, b: CourtBooking): number {
  return `${a.day}@${String(a.hour).padStart(2, '0')}`.localeCompare(`${b.day}@${String(b.hour).padStart(2, '0')}`);
}

function daySlotLabel(hour: number): string {
  return hoursLabel(hour, hour).split(' – ')[0] ?? '';
}

/** Hourly courts sell hours. Per-person and entrance listings hold one hour for the group. */
function slotHours(venue: { pricingType: string }, quantity: number | undefined): number {
  return venue.pricingType === 'per_hour' ? Math.max(1, quantity ?? 1) : 1;
}

function ordinal(value: number): string {
  const mod = value % 100;
  if (mod >= 11 && mod <= 13) return `${value}th`;
  if (value % 10 === 1) return `${value}st`;
  if (value % 10 === 2) return `${value}nd`;
  if (value % 10 === 3) return `${value}rd`;
  return `${value}th`;
}

export function freshDemo(): DemoDb {
  return clone(buildDemo(new Date('2026-11-21T00:00:00.000Z')));
}

function roleRank(role: CommunityRole): number {
  if (role === 'owner') return 0;
  if (role === 'moderator') return 1;
  return 2;
}
