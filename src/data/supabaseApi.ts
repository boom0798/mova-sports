import { courtProblem, daySlots, hoursLabel, slotKey, type CourtBooking } from '../domain/courts';
import { planPush, type PushDecision } from '../domain/push';
import { validatePost } from '../domain/validate';
import { cleanSkills } from '../domain/skill';
import { addCartLine, swatchHex, type ColorVariant, type ShopFront } from '../domain/shop';
import { sortChats, validateChatMessage } from '../domain/chat';
import { areaLockedMessage, areaLockedUntil, cleanPartnerSettings, distanceBand, distanceLabel, inviteState, isPair, PARTNER_MAX_KM, radarAngle, type InviteRow } from '../domain/partners';
import type {
  BoardRow,
  ChatKind,
  ChatMessage,
  ChatSummary,
  ChatThread,
  City,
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
  PartnerCard,
  PartnerPerson,
  PartnerSettings,
  Post,
  Profile,
  ProfilePatch,
  ReactionKind,
  Report,
  RsvpPerson,
  SignUpInput,
  Sport,
} from '../domain/types';
import { MovaError, type MovaApi } from './api';
import { getSupabase } from './supabaseClient';

type Row = Record<string, unknown>;

function asRows(value: unknown): Row[] {
  return Array.isArray(value) ? (value as Row[]) : [];
}

function mapShopProduct(row: Row) {
  const sizes = Array.isArray(row.sizes) ? row.sizes.map(String) : ['M'];
  const rawColors = Array.isArray(row.colors) ? (row.colors as ColorVariant[]) : [];
  const colors = rawColors.length
    ? rawColors.map((color) => ({
        name: String(color.name),
        hex: String(color.hex || swatchHex(String(color.name))),
        imageUrl: color.imageUrl ?? null,
        stock: color.stock ?? {},
      }))
    : [{ name: 'Black', hex: '#141414', imageUrl: text(row, 'image_url') || null, stock: Object.fromEntries(sizes.map((size) => [size, Number(row.stock ?? 0)])) }];
  return {
    id: text(row, 'slug') || text(row, 'id'),
    type: text(row, 'product_type') || 'Other',
    name: text(row, 'name'),
    category: text(row, 'category') || 'Training',
    pricePhp: Number(row.price_php ?? 0),
    sizes,
    colors,
    isNew: row.is_new === true,
  };
}

function mapVenue(row: Row) {
  return {
    id: text(row, 'id'),
    name: text(row, 'name'),
    city: (text(row, 'city') || 'tagum') as 'davao' | 'tagum',
    sports: Array.isArray(row.sports) ? row.sports.map(String) : [],
    hours: text(row, 'hours'),
    pricePerHour: Number(row.price_per_hour ?? 0),
    pricingType: (text(row, 'pricing_type') || 'per_hour') as 'free' | 'per_hour' | 'per_person' | 'entrance',
    coverUrl: text(row, 'cover_url'),
    featured: row.featured === true,
    blurb: text(row, 'blurb'),
    ownerId: text(row, 'owner_id') || null,
    address: text(row, 'address'),
    openHour: Number(row.open_hour ?? 6),
    closeHour: Number(row.close_hour ?? 22),
    closedSlots: asRows(row.closures).map((item) => slotKey(text(item, 'day'), Number(item.hour ?? 0))),
  };
}

function text(row: Row, key: string): string {
  const value = row[key];
  return typeof value === 'string' ? value : '';
}

function mapProfile(row: Row): Profile {
  const sports = Array.isArray(row.sports) ? row.sports.filter((item): item is Sport => typeof item === 'string') : [];
  return {
    id: text(row, 'id'),
    username: text(row, 'username'),
    displayName: text(row, 'display_name'),
    bio: text(row, 'bio'),
    city: (text(row, 'city') || 'tagum') as City,
    sports,
    avatarColor: text(row, 'avatar_color') || '#BEE639',
    avatarUrl: text(row, 'avatar_url') || null,
    coverUrl: text(row, 'cover_url') || null,
    homeLat: typeof row.home_lat === 'number' ? row.home_lat : null,
    homeLng: typeof row.home_lng === 'number' ? row.home_lng : null,
    createdAt: text(row, 'created_at'),
    visibility: (text(row, 'profile_visibility') || 'public') as Profile['visibility'],
    showCity: row.show_city !== false,
    allowMessages: row.allow_messages !== false,
    pushOptIn: row.push_opt_in === true,
    expoPushToken: typeof row.expo_push_token === 'string' ? row.expo_push_token : null,
    isDemo: row.is_demo === true,
    isSteward: row.is_steward === true,
    accountType: text(row, 'account_type') === 'court_owner' ? 'court_owner' : 'player',
    deletedAt: typeof row.deleted_at === 'string' ? row.deleted_at : null,
    skills: cleanSkills(row.skill_levels),
  };
}


/** Public fields from nearby_partners / my_partner_invites rows. Those functions never return an area or coordinates. */
function mapPartnerPerson(row: Row): PartnerPerson {
  return {
    id: text(row, 'user_id'),
    displayName: text(row, 'display_name') || 'Player',
    username: text(row, 'username') || 'player',
    avatarColor: text(row, 'avatar_color') || '#BEE639',
    avatarUrl: text(row, 'avatar_url') || null,
    city: (text(row, 'city') || 'tagum') as City,
    sports: Array.isArray(row.sports) ? row.sports.filter((item): item is Sport => typeof item === 'string') : [],
    skills: cleanSkills(row.skill_levels),
    note: text(row, 'note'),
  };
}

function mapInviteRow(row: Row): InviteRow {
  return {
    fromId: text(row, 'from_id'),
    toId: text(row, 'to_id'),
    status: (text(row, 'status') || 'pending') as InviteRow['status'],
    createdAt: text(row, 'created_at'),
    respondedAt: text(row, 'responded_at') || null,
  };
}

function authorFrom(row: Row | null): Post['author'] {
  if (!row) {
    return { id: '', displayName: 'Player', username: 'player', avatarColor: '#BEE639', isDemo: false, city: 'tagum' };
  }
  return {
    id: text(row, 'id'),
    displayName: text(row, 'display_name') || 'Player',
    username: text(row, 'username') || 'player',
    avatarColor: text(row, 'avatar_color') || '#BEE639',
    isDemo: row.is_demo === true,
    city: (text(row, 'city') || 'tagum') as City,
    avatarUrl: text(row, 'avatar_url') || null,
  };
}

function mapPost(row: Row, myId: string | null): Post {
  const reactions = asRows(row.reactions);
  const comments = asRows(row.comments);
  const media = asRows(row.media)
    .map((item) => ({ id: text(item, 'id'), url: text(item, 'url'), sort: Number(item.sort ?? 0) }))
    .sort((a, b) => a.sort - b.sort);
  const mine = reactions.find((item) => text(item, 'user_id') === myId);
  const joins = asRows(row.joins);
  const kind = text(row, 'kind');
  const community = (row.community as Row) ?? null;
  return {
    id: text(row, 'id'),
    authorId: text(row, 'author_id'),
    communityId: text(row, 'community_id') || null,
    city: text(row, 'city') as City,
    sport: text(row, 'sport') as Sport,
    body: text(row, 'body'),
    kind: kind === 'activity' || kind === 'invite' ? kind : 'note',
    distanceKm: typeof row.distance_km === 'number' ? row.distance_km : null,
    durationMinutes: typeof row.duration_minutes === 'number' ? row.duration_minutes : null,
    mapLat: typeof row.map_lat === 'number' ? row.map_lat : null,
    mapLng: typeof row.map_lng === 'number' ? row.map_lng : null,
    inviteAt: text(row, 'invite_at') || null,
    invitePlace: text(row, 'invite_place') || null,
    joinCount: joins.length,
    joined: Boolean(myId && joins.some((item) => text(item, 'user_id') === myId)),
    communityName: community ? text(community, 'name') || null : null,
    moderationStatus: (text(row, 'moderation_status') || 'visible') as Post['moderationStatus'],
    createdAt: text(row, 'created_at'),
    media: media.filter((item) => item.url).map(({ id, url }) => ({ id, url })),
    author: authorFrom((row.author as Row) ?? null),
    commentCount: comments.length,
      reactions: {
        cheer: reactions.filter((item) => item.kind === 'cheer').length,
        hype: reactions.filter((item) => item.kind === 'hype').length,
        respect: reactions.filter((item) => item.kind === 'respect').length,
        heart: reactions.filter((item) => item.kind === 'heart').length,
        clap: reactions.filter((item) => item.kind === 'clap').length,
        trophy: reactions.filter((item) => item.kind === 'trophy').length,
      },
    myReaction: mine ? (text(mine, 'kind') as ReactionKind) : null,
  };
}

const BOOKING_SELECT = `
  id, venue_id, user_id, hours, day, hour, status,
  venue:venues ( name, price_per_hour ),
  booker:profiles!venue_bookings_user_id_fkey ( display_name ),
  payment:payments ( total )
`;

function mapBooking(row: Row): CourtBooking {
  const venue = (row.venue as Row) ?? {};
  const booker = (row.booker as Row) ?? {};
  const payment = (row.payment as Row) ?? {};
  const hours = Number(row.hours ?? 1);
  return {
    id: text(row, 'id'),
    venueId: text(row, 'venue_id'),
    venueName: text(venue, 'name') || 'Court',
    userId: text(row, 'user_id'),
    userName: text(booker, 'display_name') || 'Player',
    day: text(row, 'day'),
    hour: Number(row.hour ?? 0),
    hours,
    status: text(row, 'status') === 'cancelled' ? 'cancelled' : 'confirmed',
    totalPhp: typeof payment.total === 'number' ? payment.total : Number(venue.price_per_hour ?? 0) * hours,
  };
}

function mapChatSummary(row: Row, myId: string): ChatSummary {
  const kind = (text(row, 'kind') || 'group') as ChatKind;
  const otherId = text(row, 'other_id');
  const lastBody = text(row, 'last_body');
  const lastSender = text(row, 'last_sender_id');
  return {
    id: text(row, 'thread_id') || null,
    kind,
    refId: text(row, 'ref_id') || null,
    title: text(row, 'title') || text(row, 'other_name') || 'Chat',
    sport: (text(row, 'sport') || null) as Sport | null,
    other: otherId
      ? authorFrom({
          id: otherId,
          display_name: row.other_name,
          username: row.other_username,
          avatar_color: row.other_avatar_color,
          avatar_url: row.other_avatar_url,
          city: row.other_city,
        })
      : null,
    lastMessage: lastSender
      ? { body: lastBody, senderId: lastSender, senderName: text(row, 'last_sender_name') || 'Player', mine: lastSender === myId }
      : null,
    lastActivityAt: text(row, 'activity_at') || text(row, 'last_at') || new Date(0).toISOString(),
    unread: Number(row.unread ?? 0),
    memberCount: Number(row.member_count ?? 0),
  };
}

const CHAT_MESSAGE_SELECT = 'id, thread_id, sender_id, body, created_at, sender:profiles!chat_messages_sender_id_fkey ( id, display_name, username, avatar_color, avatar_url, is_demo, city )';

function mapChatMessage(row: Row, myId: string): ChatMessage {
  const senderId = text(row, 'sender_id');
  return {
    id: text(row, 'id'),
    threadId: text(row, 'thread_id'),
    senderId,
    body: text(row, 'body'),
    createdAt: text(row, 'created_at'),
    mine: senderId === myId,
    sender: authorFrom((row.sender as Row) ?? null),
  };
}

const POST_SELECT = `
  id, author_id, community_id, city, sport, body, moderation_status, created_at,
  kind, distance_km, duration_minutes, map_lat, map_lng, invite_at, invite_place,
  author:profiles!posts_author_id_fkey ( id, display_name, username, avatar_color, avatar_url, is_demo, city ),
  community:communities ( name ),
  media:post_media ( id, url, sort ),
  comments ( id ),
  reactions ( kind, user_id ),
  joins:post_joins ( user_id )
`;

export function createSupabaseApi(onMutate?: () => void): MovaApi {
  const supabase = getSupabase();

  async function userId(): Promise<string> {
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) throw new MovaError('Sign in to do that.');
    return data.user.id;
  }

  async function requireProfile(): Promise<Profile> {
    const id = await userId();
    const profile = await api.getProfile(id);
    if (!profile) throw new MovaError('Your profile is not ready yet.');
    return profile;
  }

  function fail(error: { message: string } | null, fallback: string): never {
    throw new MovaError(error?.message || fallback);
  }

  const api: MovaApi = {
    mode: 'live',
    async getSession() {
      const { data } = await supabase.auth.getSession();
      if (!data.session?.user) return null;
      return api.getProfile(data.session.user.id);
    },
    async signIn(email, password) {
      const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (error || !data.user) fail(error, 'Sign-in failed.');
      onMutate?.();
      const profile = await api.getProfile(data.user.id);
      if (!profile) throw new MovaError('Signed in, but the profile row is missing. Apply the database migrations.');
      return profile;
    },
    async signUp(input) {
      const { data, error } = await supabase.auth.signUp({
        email: input.email.trim(),
        password: input.password,
        options: {
          data: {
            display_name: input.displayName.trim(),
            username: input.username.trim().toLowerCase(),
            city: input.city,
            account_type: input.accountType === 'court_owner' ? 'court_owner' : 'player',
          },
        },
      });
      if (error) fail(error, 'Could not create the account.');
      if (!data.session || !data.user) {
        throw new MovaError('Check your email to confirm the account, then sign in.');
      }
      onMutate?.();
      const profile = await api.getProfile(data.user.id);
      if (!profile) throw new MovaError('Account created. Sign in again once the profile trigger finishes.');
      return profile;
    },
    async signInDemo() {
      throw new MovaError('Sample players are only available before Supabase is configured.');
    },
    async signOut() {
      const { error } = await supabase.auth.signOut();
      if (error) fail(error, 'Could not sign out.');
      onMutate?.();
    },
    async deleteAccount() {
      const { error } = await supabase.functions.invoke('delete-account', { body: {} });
      if (error) fail(error, 'The delete-account function did not finish. Confirm it is deployed.');
      await supabase.auth.signOut();
      onMutate?.();
    },
    async resetDemo() {
      throw new MovaError('Reset is only for demo mode on this device.');
    },
    async updateProfile(patch: ProfilePatch) {
      const id = await userId();
      const row: Row = {};
      if (patch.displayName !== undefined) row.display_name = patch.displayName.trim();
      if (patch.username !== undefined) row.username = patch.username.trim().toLowerCase();
      if (patch.bio !== undefined) row.bio = patch.bio;
      if (patch.city) row.city = patch.city;
      if (patch.sports) row.sports = patch.sports;
      if (patch.visibility) row.profile_visibility = patch.visibility;
      if (patch.showCity !== undefined) row.show_city = patch.showCity;
      if (patch.allowMessages !== undefined) row.allow_messages = patch.allowMessages;
      if (patch.pushOptIn !== undefined) row.push_opt_in = patch.pushOptIn;
      if (patch.expoPushToken !== undefined) row.expo_push_token = patch.expoPushToken;
      if (patch.avatarUrl !== undefined) row.avatar_url = patch.avatarUrl;
      if (patch.coverUrl !== undefined) row.cover_url = patch.coverUrl;
      if (patch.homeLat !== undefined) row.home_lat = patch.homeLat;
      if (patch.homeLng !== undefined) row.home_lng = patch.homeLng;
      if (patch.skills !== undefined) row.skill_levels = cleanSkills(patch.skills);
      const { error } = await supabase.from('profiles').update(row).eq('id', id);
      if (error) fail(error, 'Could not update your profile.');
      onMutate?.();
      return requireProfile();
    },
    async getProfile(id) {
      const { data, error } = await supabase.from('profiles').select('*').eq('id', id).maybeSingle();
      if (error) fail(error, 'Could not load that profile.');
      return data ? mapProfile(data as Row) : null;
    },
    async listPeople() {
      const { data, error } = await supabase.from('profiles').select('*').is('deleted_at', null).limit(100);
      if (error) fail(error, 'Could not load players.');
      return asRows(data).map(mapProfile);
    },
    async listPosts(filter: FeedFilter) {
      const myId = (await supabase.auth.getUser()).data.user?.id ?? null;
      let query = supabase.from('posts').select(POST_SELECT).eq('moderation_status', 'visible').order('created_at', { ascending: false }).limit(60);
      if (filter.city !== 'all') query = query.eq('city', filter.city);
      if (filter.sport !== 'all') query = query.eq('sport', filter.sport);
      const { data, error } = await query;
      if (error) fail(error, 'Could not load the pulse.');
      let posts = asRows(data).map((row) => mapPost(row, myId));
      if (filter.followingOnly) {
        if (!myId) return [];
        const { data: follows, error: followError } = await supabase.from('follows').select('followee_id').eq('follower_id', myId);
        if (followError) fail(followError, 'Could not load who you follow.');
        const ids = new Set(asRows(follows).map((row) => text(row, 'followee_id')));
        ids.add(myId);
        posts = posts.filter((post) => ids.has(post.authorId));
      }
      return posts;
    },
    async listPostsByAuthor(authorId) {
      const myId = (await supabase.auth.getUser()).data.user?.id ?? null;
      const { data, error } = await supabase.from('posts').select(POST_SELECT).eq('author_id', authorId).order('created_at', { ascending: false });
      if (error) fail(error, 'Could not load posts.');
      return asRows(data).map((row) => mapPost(row, myId));
    },
    async getPost(id) {
      const myId = (await supabase.auth.getUser()).data.user?.id ?? null;
      const { data, error } = await supabase.from('posts').select(POST_SELECT).eq('id', id).maybeSingle();
      if (error) fail(error, 'Could not load that post.');
      return data ? mapPost(data as Row, myId) : null;
    },
    async createPost(input) {
      const id = await userId();
      const problem = validatePost(input);
      if (problem) throw new MovaError(problem);
      const { data, error } = await supabase
        .from('posts')
        .insert({
          author_id: id,
          community_id: input.communityId,
          city: input.city,
          sport: input.sport,
          body: input.body.trim(),
          kind: input.kind ?? 'note',
          distance_km: input.distanceKm ?? null,
          duration_minutes: input.durationMinutes ?? null,
          map_lat: input.mapLat ?? null,
          map_lng: input.mapLng ?? null,
          invite_at: input.kind === 'invite' ? input.inviteAt ?? null : null,
          invite_place: input.kind === 'invite' ? input.invitePlace?.trim() ?? null : null,
        })
        .select('id')
        .single();
      if (error || !data) fail(error, 'Could not publish that post.');
      if (input.mediaUrl) {
        const uploaded = await uploadMedia(input.mediaUrl, text(data as Row, 'id'), id);
        if (uploaded) {
          const { error: mediaError } = await supabase.from('post_media').insert({ post_id: text(data as Row, 'id'), url: uploaded, sort: 0 });
          if (mediaError) fail(mediaError, 'The post went up, but the photo did not.');
        }
      }
      onMutate?.();
      const post = await api.getPost(text(data as Row, 'id'));
      if (!post) throw new MovaError('The post was created but could not be read back.');
      return post;
    },
    async toggleJoinPost(postId) {
      const id = await userId();
      const { data: existing } = await supabase.from('post_joins').select('post_id').eq('post_id', postId).eq('user_id', id).maybeSingle();
      if (existing) {
        const { error } = await supabase.from('post_joins').delete().eq('post_id', postId).eq('user_id', id);
        if (error) fail(error, 'Could not leave that invite.');
        onMutate?.();
        return false;
      }
      const { error } = await supabase.from('post_joins').insert({ post_id: postId, user_id: id });
      if (error) throw new MovaError('You cannot join that invite. It may be your own, or the time has passed.');
      onMutate?.();
      return true;
    },
    async listPostJoiners(postId) {
      const { data, error } = await supabase
        .from('post_joins')
        .select('person:profiles!post_joins_user_id_fkey ( id, display_name, username, avatar_color, avatar_url, is_demo, city )')
        .eq('post_id', postId);
      if (error) fail(error, 'Could not load who is joining.');
      return asRows(data).map((row) => authorFrom((row.person as Row) ?? null));
    },
    async react(postId, kind) {
      const id = await userId();
      const { data: existing } = await supabase.from('reactions').select('kind').eq('post_id', postId).eq('user_id', id).maybeSingle();
      if (existing && (existing as Row).kind === kind) {
        const { error } = await supabase.from('reactions').delete().eq('post_id', postId).eq('user_id', id);
        if (error) fail(error, 'Could not update your reaction.');
      } else if (existing) {
        const { error } = await supabase.from('reactions').update({ kind }).eq('post_id', postId).eq('user_id', id);
        if (error) fail(error, 'Could not update your reaction.');
      } else {
        const { error } = await supabase.from('reactions').insert({ post_id: postId, user_id: id, kind });
        if (error) fail(error, 'Could not update your reaction.');
      }
      onMutate?.();
    },
    async listComments(postId) {
      const { data, error } = await supabase
        .from('comments')
        .select('id, post_id, author_id, body, created_at, author:profiles!comments_author_id_fkey ( id, display_name, username, avatar_color, is_demo, city )')
        .eq('post_id', postId)
        .order('created_at', { ascending: true });
      if (error) fail(error, 'Could not load comments.');
      return asRows(data).map((row) => {
        const comment: Comment = {
          id: text(row, 'id'),
          postId: text(row, 'post_id'),
          authorId: text(row, 'author_id'),
          body: text(row, 'body'),
          createdAt: text(row, 'created_at'),
          author: authorFrom((row.author as Row) ?? null),
        };
        return comment;
      });
    },
    async comment(postId, body) {
      const id = await userId();
      const { error } = await supabase.from('comments').insert({ post_id: postId, author_id: id, body: body.trim() });
      if (error) fail(error, 'Could not comment.');
      onMutate?.();
    },
    async listCommunities(filter) {
      const myId = (await supabase.auth.getUser()).data.user?.id ?? null;
      let query = supabase.from('communities').select('*').order('name');
      if (filter.city !== 'all') query = query.eq('city', filter.city);
      if (filter.sport !== 'all') query = query.eq('sport', filter.sport);
      const { data, error } = await query;
      if (error) fail(error, 'Could not load communities.');
      return Promise.all(asRows(data).map((row) => hydrateCommunity(row, myId)));
    },
    async getCommunity(id) {
      const myId = (await supabase.auth.getUser()).data.user?.id ?? null;
      const { data, error } = await supabase.from('communities').select('*').eq('id', id).maybeSingle();
      if (error) fail(error, 'Could not load that community.');
      return data ? hydrateCommunity(data as Row, myId) : null;
    },
    async listMembers(communityId) {
      const { data, error } = await supabase
        .from('community_members')
        .select('user_id, role, profile:profiles!community_members_user_id_fkey ( id, display_name, username, avatar_color, is_demo, city )')
        .eq('community_id', communityId);
      if (error) fail(error, 'Could not load members.');
      return asRows(data).map((row) => {
        const member: Member = {
          userId: text(row, 'user_id'),
          role: text(row, 'role') as CommunityRole,
          profile: authorFrom((row.profile as Row) ?? null),
        };
        return member;
      });
    },
    async createCommunity(input) {
      const id = await userId();
      const { data, error } = await supabase
        .from('communities')
        .insert({
          name: input.name.trim(),
          city: input.city,
          sport: input.sport,
          description: input.description.trim(),
          created_by: id,
        })
        .select('*')
        .single();
      if (error || !data) fail(error, 'Could not create the community.');
      const communityId = text(data as Row, 'id');
      const { error: memberError } = await supabase.from('community_members').insert({ community_id: communityId, user_id: id, role: 'owner' });
      if (memberError) fail(memberError, 'The community exists but you were not added as owner.');
      onMutate?.();
      const community = await api.getCommunity(communityId);
      if (!community) throw new MovaError('Community created but not readable yet.');
      return community;
    },
    async joinCommunity(id) {
      const user = await userId();
      const { error } = await supabase.from('community_members').insert({ community_id: id, user_id: user, role: 'member' });
      if (error && !error.message.toLowerCase().includes('duplicate')) fail(error, 'Could not join.');
      onMutate?.();
    },
    async leaveCommunity(id) {
      const user = await userId();
      const { error } = await supabase.rpc('leave_community', { p_community_id: id });
      if (error) {
        const { error: deleteError } = await supabase.from('community_members').delete().eq('community_id', id).eq('user_id', user);
        if (deleteError) fail(error, 'Could not leave.');
      }
      onMutate?.();
    },
    async setMemberRole(communityId, memberId, role) {
      const { error } = await supabase.rpc('set_member_role', {
        p_community_id: communityId,
        p_user_id: memberId,
        p_role: role,
      });
      if (error) fail(error, 'Could not change that role.');
      onMutate?.();
    },
    async listEvents(filter) {
      const myId = (await supabase.auth.getUser()).data.user?.id ?? null;
      let query = supabase
        .from('events')
        .select('*, host:profiles!events_host_id_fkey ( id, display_name, username, avatar_color, is_demo, city ), community:communities ( name )')
        .order('starts_at', { ascending: true });
      if (filter.city !== 'all') query = query.eq('city', filter.city);
      if (filter.sport !== 'all') query = query.eq('sport', filter.sport);
      const cutoff = new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString();
      query = filter.when === 'upcoming' ? query.gte('starts_at', cutoff) : query.lt('starts_at', cutoff);
      const { data, error } = await query;
      if (error) fail(error, 'Could not load sessions.');
      const rows = asRows(data);
      return hydrateEvents(rows, myId);
    },
    async getEvent(id) {
      const myId = (await supabase.auth.getUser()).data.user?.id ?? null;
      const { data, error } = await supabase
        .from('events')
        .select('*, host:profiles!events_host_id_fkey ( id, display_name, username, avatar_color, is_demo, city ), community:communities ( name )')
        .eq('id', id)
        .maybeSingle();
      if (error) fail(error, 'Could not load that session.');
      if (!data) return null;
      const [event] = await hydrateEvents([data as Row], myId);
      return event ?? null;
    },
    async listRsvps(eventId) {
      const { data, error } = await supabase.rpc('event_roster', { p_event_id: eventId });
      if (error) fail(error, 'Could not load the roster.');
      return asRows(data).map((row) => {
        const person: RsvpPerson = {
          userId: text(row, 'user_id'),
          displayName: text(row, 'display_name'),
          username: text(row, 'username'),
          status: text(row, 'status') === 'waitlist' ? 'waitlist' : 'going',
          waitlistPosition: typeof row.waitlist_position === 'number' ? row.waitlist_position : null,
          checkedIn: row.checked_in === true,
        };
        return person;
      });
    },
    async createEvent(input) {
      const id = await userId();
      const { data, error } = await supabase
        .from('events')
        .insert({
          community_id: input.communityId,
          host_id: id,
          title: input.title.trim(),
          sport: input.sport,
          city: input.city,
          description: input.description.trim(),
          starts_at: input.startsAt,
          timezone: input.timezone,
          location_name: input.locationName.trim(),
          address: input.address.trim(),
          lat: input.lat,
          lng: input.lng,
          capacity: input.capacity,
          cover_url: input.coverUrl ?? null,
          skill_level: input.skillLevel ?? 'all',
          format: input.format ?? 'social',
          price_php: input.pricePhp ?? null,
          duration_minutes: input.durationMinutes ?? null,
        })
        .select('id')
        .single();
      if (error || !data) fail(error, 'Could not create the session.');
      onMutate?.();
      const event = await api.getEvent(text(data as Row, 'id'));
      if (!event) throw new MovaError('Session created but not readable yet.');
      return event;
    },
    async rsvp(eventId) {
      const { data, error } = await supabase.rpc('rsvp_event', { p_event_id: eventId });
      if (error) fail(error, 'Could not RSVP.');
      onMutate?.();
      const status = text(data as Row, 'status');
      return { status: status === 'waitlist' ? 'waitlist' : 'going' };
    },
    async cancelRsvp(eventId) {
      const { error } = await supabase.rpc('cancel_rsvp', { p_event_id: eventId });
      if (error) fail(error, 'Could not cancel.');
      onMutate?.();
    },
    async checkIn(eventId, token) {
      const { data, error } = await supabase.rpc('check_in', { p_event_id: eventId, p_token: token.trim() });
      if (error) fail(error, 'Could not check that player in.');
      onMutate?.();
      const row = (data ?? {}) as Row;
      return { already: row.already === true, name: text(row, 'display_name') || 'Player' };
    },
    async markAttended(eventId, attendedUserId) {
      const { data, error } = await supabase.rpc('mark_attended', { p_event_id: eventId, p_user_id: attendedUserId });
      if (error) fail(error, 'Could not mark attendance.');
      onMutate?.();
      const row = (data ?? {}) as Row;
      return { already: row.already === true, name: text(row, 'display_name') || 'Player' };
    },
    async board(sport, city) {
      const { data, error } = await supabase.rpc('attendance_board', { p_sport: sport, p_city: city });
      if (error) fail(error, 'Could not load the attendance board.');
      return asRows(data).map((row) => {
        const item: BoardRow = {
          userId: text(row, 'user_id'),
          displayName: text(row, 'display_name'),
          username: text(row, 'username'),
          sport,
          city,
          sessions: Number(row.sessions ?? 0),
          kind: 'attendance',
          demo: row.is_demo === true,
        };
        return item;
      });
    },
    async listNotifications() {
      const id = await userId();
      const { data, error } = await supabase.from('notifications').select('*').eq('user_id', id).order('created_at', { ascending: false }).limit(50);
      if (error) fail(error, 'Could not load notifications.');
      return asRows(data).map((row) => ({
        id: text(row, 'id'),
        userId: text(row, 'user_id'),
        type: text(row, 'type'),
        title: text(row, 'title'),
        body: text(row, 'body'),
        readAt: typeof row.read_at === 'string' ? row.read_at : null,
        createdAt: text(row, 'created_at'),
        idempotencyKey: text(row, 'idempotency_key'),
      }));
    },
    async markAllNotificationsRead() {
      const id = await userId();
      const now = new Date().toISOString();
      const { error } = await supabase.from('notifications').update({ read_at: now }).eq('user_id', id).is('read_at', null);
      if (error) fail(error, 'Could not mark notifications read.');
      await supabase.from('messages').update({ read_at: now }).eq('recipient_id', id).is('read_at', null);
      onMutate?.();
    },
    async sendTestNotification() {
      const me = await requireProfile();
      const decision: PushDecision = planPush({
        optIn: me.pushOptIn,
        token: me.expoPushToken,
        delivery: 'absent',
        title: 'MOVA test',
        replay: false,
      });
      const { error } = await supabase.functions.invoke('push', { body: { kind: 'test' } });
      if (error) fail(error, 'The push function did not accept the test. In-app delivery still depends on that function.');
      onMutate?.();
      return decision;
    },
    async listNotes() {
      const id = await userId();
      const { data, error } = await supabase
        .from('messages')
        .select('id, sender_id, recipient_id, body, read_at, created_at')
        .or(`sender_id.eq.${id},recipient_id.eq.${id}`)
        .order('created_at', { ascending: false });
      if (error) fail(error, 'Could not load notes.');
      const ids = new Set<string>();
      asRows(data).forEach((row) => {
        ids.add(text(row, 'sender_id'));
        ids.add(text(row, 'recipient_id'));
      });
      const { data: people } = await supabase.from('profiles').select('id, display_name').in('id', [...ids]);
      const names = new Map(asRows(people).map((row) => [text(row, 'id'), text(row, 'display_name')]));
      return asRows(data).map((row) => ({
        id: text(row, 'id'),
        senderId: text(row, 'sender_id'),
        recipientId: text(row, 'recipient_id'),
        body: text(row, 'body'),
        readAt: typeof row.read_at === 'string' ? row.read_at : null,
        createdAt: text(row, 'created_at'),
        senderName: names.get(text(row, 'sender_id')) || 'Player',
        recipientName: names.get(text(row, 'recipient_id')) || 'Player',
      }));
    },
    async sendNote(toUserId, body) {
      const id = await userId();
      const { error } = await supabase.from('messages').insert({ sender_id: id, recipient_id: toUserId, body: body.trim() });
      if (error) fail(error, 'Could not send that note.');
      onMutate?.();
    },
    async listChats() {
      const id = await userId();
      const { data, error } = await supabase.rpc('my_chats');
      if (error) fail(error, 'Could not load your chats.');
      return sortChats(asRows(data).map((row) => mapChatSummary(row, id)));
    },
    async getChat(threadId) {
      const id = await userId();
      const { data, error } = await supabase.rpc('my_chats', { p_thread: threadId });
      if (error) fail(error, 'Could not load that chat.');
      const row = asRows(data)[0];
      if (!row) return null;
      const summary = mapChatSummary(row, id);
      const thread: ChatThread = { ...summary, id: threadId, blocked: row.blocked === true };
      return thread;
    },
    async listChatMessages(threadId) {
      const id = await userId();
      // Row Level Security already filters the rows; the access check turns "no rows" into a clear reason.
      const [access, messages] = await Promise.all([
        supabase.rpc('can_read_chat', { p_thread: threadId }),
        supabase.from('chat_messages').select(CHAT_MESSAGE_SELECT).eq('thread_id', threadId).order('created_at', { ascending: false }).limit(200),
      ]);
      if (access.error) fail(access.error, 'Could not open that chat.');
      if (access.data !== true) throw new MovaError('This chat is not open to you.');
      if (messages.error) fail(messages.error, 'Could not load messages.');
      return asRows(messages.data).map((row) => mapChatMessage(row, id)).reverse();
    },
    async sendChatMessage(threadId, body) {
      const id = await userId();
      const checked = validateChatMessage(body);
      if (!checked.ok) throw new MovaError(checked.error);
      const { data, error } = await supabase
        .from('chat_messages')
        .insert({ thread_id: threadId, sender_id: id, body: checked.body })
        .select(CHAT_MESSAGE_SELECT)
        .single();
      if (error) {
        if (error.code === '42501') throw new MovaError('You cannot post in this chat.');
        fail(error, 'Could not send that message.');
      }
      return mapChatMessage(data as Row, id);
    },
    async markChatRead(threadId) {
      const { error } = await supabase.rpc('mark_chat_read', { p_thread: threadId });
      if (error) fail(error, 'Could not update the chat.');
    },
    async openEventChat(eventId) {
      const { data, error } = await supabase.rpc('open_event_chat', { p_event: eventId });
      if (error) fail(error, 'Could not open the session chat.');
      if (typeof data !== 'string') throw new MovaError('Could not open the session chat.');
      return data;
    },
    async openGroupChat(communityId) {
      const { data, error } = await supabase.rpc('open_group_chat', { p_community: communityId });
      if (error) fail(error, 'Could not open the group chat.');
      if (typeof data !== 'string') throw new MovaError('Could not open the group chat.');
      return data;
    },
    async getPartnerSettings(): Promise<PartnerSettings> {
      const id = await userId();
      const [settings, log] = await Promise.all([
        supabase.from('partner_settings').select('looking, city, area, sports, note, updated_at').eq('user_id', id).maybeSingle(),
        // Row Level Security returns only my own area picks.
        supabase.from('partner_area_log').select('area, changed_at').eq('user_id', id).order('changed_at', { ascending: true }),
      ]);
      if (settings.error) fail(settings.error, 'Could not load your partner settings.');
      if (log.error) fail(log.error, 'Could not load your partner settings.');
      const changes = asRows(log.data).map((row) => ({ area: text(row, 'area'), changedAt: text(row, 'changed_at') }));
      const locked = areaLockedUntil(changes, new Date());
      const areaLocked = locked ? locked.toISOString() : null;
      const data = settings.data;
      if (!data) {
        const me = await requireProfile();
        return { looking: false, city: me.city, area: null, sports: [...me.sports], note: '', updatedAt: null, areaLockedUntil: areaLocked };
      }
      const row = data as Row;
      return {
        looking: row.looking === true,
        city: (text(row, 'city') || 'tagum') as City,
        area: text(row, 'area') || null,
        sports: Array.isArray(row.sports) ? row.sports.filter((item): item is Sport => typeof item === 'string') : [],
        note: text(row, 'note'),
        updatedAt: text(row, 'updated_at') || null,
        areaLockedUntil: areaLocked,
      };
    },
    async savePartnerSettings(input) {
      const id = await userId();
      const checked = cleanPartnerSettings(input);
      if (!checked.ok) throw new MovaError(checked.error);
      // The database enforces the weekly area limit; check first so the message is friendly.
      const current = await api.getPartnerSettings();
      if (current.areaLockedUntil && checked.value.area && checked.value.area !== current.area) {
        throw new MovaError(areaLockedMessage(new Date(current.areaLockedUntil)));
      }
      const { error } = await supabase
        .from('partner_settings')
        .upsert({ user_id: id, ...checked.value }, { onConflict: 'user_id' });
      if (error) {
        if (/area_change_limit/.test(error.message ?? '')) {
          const again = await api.getPartnerSettings();
          throw new MovaError(again.areaLockedUntil ? areaLockedMessage(new Date(again.areaLockedUntil)) : 'You can pick a new area twice a week.');
        }
        fail(error, 'Could not save your partner settings.');
      }
      onMutate?.();
      return api.getPartnerSettings();
    },
    async listPartners(filter) {
      const id = await userId();
      const [found, invites] = await Promise.all([
        supabase.rpc('nearby_partners', {
          p_sport: filter.sport,
          p_fits_level: filter.fitsMyLevel,
          p_max_km: Math.min(filter.maxKm, PARTNER_MAX_KM),
        }),
        // Row Level Security returns only invites I am part of.
        supabase.from('partner_invites').select('from_id, to_id, status, created_at, responded_at'),
      ]);
      if (found.error) fail(found.error, 'Could not load players nearby.');
      if (invites.error) fail(invites.error, 'Could not load your invites.');
      const rows = asRows(invites.data).map(mapInviteRow);
      return asRows(found.data).map((row): PartnerCard => {
        const person = mapPartnerPerson(row);
        const km = Number(row.km ?? 0);
        return {
          ...person,
          km,
          distanceLabel: distanceLabel(km),
          band: distanceBand(km),
          angle: radarAngle(id, person.id),
          invite: inviteState(rows.find((item) => isPair(item, id, person.id)), id),
        };
      });
    },
    async listPartnerInvites() {
      const { data, error } = await supabase.rpc('my_partner_invites');
      if (error) fail(error, 'Could not load your invites.');
      return asRows(data).map((row) => ({
        person: mapPartnerPerson(row),
        distanceLabel: typeof row.km === 'number' ? distanceLabel(row.km) : null,
        createdAt: text(row, 'created_at'),
      }));
    },
    async invitePartner(targetId) {
      const { error } = await supabase.rpc('invite_partner', { p_to: targetId });
      if (error) fail(error, 'Could not send the invite.');
      onMutate?.();
    },
    async respondPartnerInvite(fromId, accept) {
      const { data, error } = await supabase.rpc('respond_partner_invite', { p_from: fromId, p_accept: accept });
      if (error) fail(error, 'Could not answer the invite.');
      onMutate?.();
      return typeof data === 'string' ? data : null;
    },
    async cancelPartnerInvite(targetId) {
      const { error } = await supabase.rpc('cancel_partner_invite', { p_to: targetId });
      if (error) fail(error, 'Could not cancel the invite.');
      onMutate?.();
    },
    async getDirectChatWith(otherId) {
      const { data, error } = await supabase.rpc('direct_chat_with', { p_other: otherId });
      if (error) fail(error, 'Could not find that chat.');
      return typeof data === 'string' ? data : null;
    },
    async follow(targetId) {
      const id = await userId();
      const { error } = await supabase.from('follows').insert({ follower_id: id, followee_id: targetId });
      if (error && !error.message.toLowerCase().includes('duplicate')) fail(error, 'Could not follow.');
      onMutate?.();
    },
    async unfollow(targetId) {
      const id = await userId();
      const { error } = await supabase.from('follows').delete().eq('follower_id', id).eq('followee_id', targetId);
      if (error) fail(error, 'Could not unfollow.');
      onMutate?.();
    },
    async isFollowing(targetId) {
      const id = (await supabase.auth.getUser()).data.user?.id;
      if (!id) return false;
      const { data, error } = await supabase.from('follows').select('follower_id').eq('follower_id', id).eq('followee_id', targetId).maybeSingle();
      if (error) return false;
      return Boolean(data);
    },
    async followerCount(targetId) {
      const [{ count: followers }, { count: following }] = await Promise.all([
        supabase.from('follows').select('follower_id', { count: 'exact', head: true }).eq('followee_id', targetId),
        supabase.from('follows').select('followee_id', { count: 'exact', head: true }).eq('follower_id', targetId),
      ]);
      return { followers: followers ?? 0, following: following ?? 0 };
    },
    async report(input) {
      const id = await userId();
      const { error } = await supabase.from('reports').insert({
        reporter_id: id,
        target_type: input.targetType,
        target_id: input.targetId,
        reason: input.reason,
        details: input.details,
      });
      if (error) fail(error, 'Could not send the report.');
      onMutate?.();
    },
    async block(targetId) {
      const id = await userId();
      const { error } = await supabase.from('blocks').insert({ blocker_id: id, blocked_id: targetId });
      if (error && !error.message.toLowerCase().includes('duplicate')) fail(error, 'Could not block.');
      await supabase.from('follows').delete().eq('follower_id', id).eq('followee_id', targetId);
      await supabase.from('follows').delete().eq('follower_id', targetId).eq('followee_id', id);
      onMutate?.();
    },
    async unblock(targetId) {
      const id = await userId();
      const { error } = await supabase.from('blocks').delete().eq('blocker_id', id).eq('blocked_id', targetId);
      if (error) fail(error, 'Could not unblock.');
      onMutate?.();
    },
    async listBlocks() {
      const id = await userId();
      const { data, error } = await supabase.from('blocks').select('blocked:profiles!blocks_blocked_id_fkey ( * )').eq('blocker_id', id);
      if (error) fail(error, 'Could not load blocks.');
      return asRows(data)
        .map((row) => row.blocked as Row)
        .filter(Boolean)
        .map(mapProfile);
    },
    async listReports() {
      const { data, error } = await supabase.rpc('list_reports');
      if (error) fail(error, 'Could not load reports.');
      return asRows(data).map((row) => ({
        id: text(row, 'id'),
        reporterId: text(row, 'reporter_id'),
        targetType: text(row, 'target_type') as Report['targetType'],
        targetId: text(row, 'target_id'),
        reason: text(row, 'reason'),
        details: text(row, 'details'),
        status: (text(row, 'status') || 'open') as Report['status'],
        createdAt: text(row, 'created_at'),
        reporterName: text(row, 'reporter_name'),
      }));
    },
    async resolveReport(id, action) {
      const { error } = await supabase.rpc('resolve_report', { p_id: id, p_action: action });
      if (error) fail(error, 'Could not resolve the report.');
      onMutate?.();
    },
    async canModerate() {
      const { data, error } = await supabase.rpc('can_moderate');
      if (error) return false;
      return data === true;
    },
    async toggleSave(eventId) {
      const id = await userId();
      const existing = await supabase.from('saved_events').select('event_id').eq('user_id', id).eq('event_id', eventId).maybeSingle();
      if (existing.data) {
        const { error } = await supabase.from('saved_events').delete().eq('user_id', id).eq('event_id', eventId);
        if (error) fail(error, 'Could not update the bookmark.');
        onMutate?.();
        return false;
      }
      const { error } = await supabase.from('saved_events').insert({ user_id: id, event_id: eventId });
      if (error) fail(error, 'Could not save that session.');
      onMutate?.();
      return true;
    },
    async listGallery() {
      const { data, error } = await supabase.from('gallery_items').select('*, owner:profiles!gallery_items_owner_id_fkey(display_name)').order('created_at', { ascending: false }).limit(60);
      if (error) fail(error, 'Could not load the gallery.');
      return asRows(data).map((row) => ({
        id: text(row, 'id'),
        ownerId: text(row, 'owner_id'),
        eventId: text(row, 'event_id') || null,
        url: text(row, 'url'),
        caption: text(row, 'caption'),
        category: text(row, 'category'),
        createdAt: text(row, 'created_at'),
        ownerName: text((row.owner as Row) ?? {}, 'display_name') || 'Player',
      }));
    },
    async addGalleryItem(input) {
      const id = await userId();
      const uploaded = await uploadMedia(input.url, `gallery-${Date.now()}`, id);
      const { data, error } = await supabase.from('gallery_items').insert({
        owner_id: id,
        event_id: input.eventId,
        url: uploaded ?? input.url,
        caption: input.caption,
        category: input.category,
      }).select('id, created_at').single();
      if (error || !data) fail(error, 'Could not add that photo.');
      onMutate?.();
      const me = await requireProfile();
      return {
        id: text(data as Row, 'id'),
        ownerId: id,
        eventId: input.eventId,
        url: uploaded ?? input.url,
        caption: input.caption,
        category: input.category,
        createdAt: text(data as Row, 'created_at'),
        ownerName: me.displayName,
      };
    },
    async removeGalleryItem(itemId) {
      const { error } = await supabase.from('gallery_items').delete().eq('id', itemId);
      if (error) fail(error, 'Could not remove that photo.');
      onMutate?.();
    },
    async setEventCover(eventId, url) {
      const id = await userId();
      const stored = url ? await uploadMedia(url, `event-${eventId}`, id) : null;
      const { error } = await supabase.from('events').update({ cover_url: stored ?? url }).eq('id', eventId);
      if (error) fail(error, 'Could not update the cover.');
      onMutate?.();
    },
    async listVenues() {
      const { data, error } = await supabase
        .from('venues')
        .select('*, closures:venue_closures ( day, hour )')
        .order('featured', { ascending: false });
      if (error) fail(error, 'Could not load venues.');
      return asRows(data).map(mapVenue);
    },
    async setVenueCover(venueId, url) {
      const id = await userId();
      const stored = url ? await uploadMedia(url, `venue-${venueId}`, id) : null;
      const { error } = await supabase.from('venues').update({ cover_url: stored ?? url }).eq('id', venueId);
      if (error) fail(error, 'Could not update the venue photo.');
      onMutate?.();
    },
    async venueSlots(venueId, day) {
      const venue = (await api.listVenues()).find((item) => item.id === venueId);
      if (!venue) throw new MovaError('That court is gone.');
      const { data, error } = await supabase.rpc('court_day', { p_venue_id: venueId, p_day: day });
      if (error) fail(error, 'Could not load the open hours.');
      const taken = asRows(data).map((row) => ({ day, hour: Number(row.hour ?? 0), hours: Number(row.hours ?? 1), status: 'confirmed' as const }));
      return daySlots(venue, taken, day, new Date());
    },
    async listMyBookings() {
      const id = await userId();
      const { data, error } = await supabase
        .from('venue_bookings')
        .select(BOOKING_SELECT)
        .eq('user_id', id)
        .order('day', { ascending: true })
        .order('hour', { ascending: true });
      if (error) fail(error, 'Could not load your bookings.');
      return asRows(data).map(mapBooking);
    },
    async listOwnerBookings() {
      const id = await userId();
      const { data: owned, error: ownedError } = await supabase.from('venues').select('id').eq('owner_id', id);
      if (ownedError) fail(ownedError, 'Could not load your courts.');
      const ids = asRows(owned).map((row) => text(row, 'id'));
      if (ids.length === 0) return [];
      const { data, error } = await supabase
        .from('venue_bookings')
        .select(BOOKING_SELECT)
        .in('venue_id', ids)
        .order('day', { ascending: true })
        .order('hour', { ascending: true });
      if (error) fail(error, 'Could not load bookings for your courts.');
      return asRows(data).map(mapBooking);
    },
    async saveVenue(input) {
      const id = await userId();
      const problem = courtProblem(input);
      if (problem) throw new MovaError(problem);
      const row = {
        name: input.name.trim(),
        city: input.city,
        sports: input.sports,
        address: input.address.trim(),
        blurb: input.blurb.trim(),
        price_per_hour: input.pricingType === 'free' ? 0 : Math.round(input.pricePerHour),
        pricing_type: input.pricingType,
        open_hour: input.openHour,
        close_hour: input.closeHour,
        hours: hoursLabel(input.openHour, input.closeHour),
      };
      const query = input.id
        ? supabase.from('venues').update(row).eq('id', input.id).eq('owner_id', id)
        : supabase.from('venues').insert({ ...row, owner_id: id });
      const { data, error } = await query.select('*, closures:venue_closures ( day, hour )').single();
      if (error || !data) fail(error, 'Could not save the court. Only court owner accounts can list courts.');
      onMutate?.();
      return mapVenue(data as Row);
    },
    async setSlotClosed(venueId, day, hour, closed) {
      if (closed) {
        const slot = (await api.venueSlots(venueId, day)).find((item) => item.hour === hour);
        if (slot?.state === 'booked') throw new MovaError('That hour is booked. Cancel the booking first.');
      }
      const { error } = closed
        ? await supabase.from('venue_closures').upsert({ venue_id: venueId, day, hour })
        : await supabase.from('venue_closures').delete().eq('venue_id', venueId).eq('day', day).eq('hour', hour);
      if (error) fail(error, 'Could not change that hour.');
      onMutate?.();
    },
    async cancelBooking(bookingId) {
      const { error } = await supabase.rpc('cancel_court_booking', { p_booking_id: bookingId });
      if (error) fail(error, 'Could not cancel that booking.');
      onMutate?.();
    },
    async listRaces() {
      const { data, error } = await supabase.from('races').select('*, tiers:ticket_tiers(*)');
      if (error) fail(error, 'Could not load races.');
      return asRows(data).map((row) => ({
        id: text(row, 'id'),
        title: text(row, 'title'),
        city: text(row, 'city') as 'davao' | 'tagum',
        kind: text(row, 'kind') === 'tournament' ? 'tournament' as const : 'run' as const,
        whenLabel: text(row, 'when_label'),
        coverUrl: text(row, 'cover_url'),
        blurb: text(row, 'blurb'),
        tiers: asRows(row.tiers).map((tier) => ({
          id: text(tier, 'id'),
          raceId: text(tier, 'race_id'),
          name: text(tier, 'name'),
          pricePhp: Number(tier.price_php ?? 0),
          capacity: Number(tier.capacity ?? 0),
          sold: Number(tier.sold ?? 0),
          inclusions: text(tier, 'inclusions'),
        })),
      }));
    },
    async listCart() {
      const id = await userId();
      const { data, error } = await supabase.from('cart_items').select('*').eq('user_id', id);
      if (error) fail(error, 'Could not load the cart.');
      return asRows(data).map((row) => ({ userId: id, productId: text(row, 'product_id') || text(row, 'slug'), color: text(row, 'color') || 'Black', size: text(row, 'size'), qty: Number(row.qty ?? 1) }));
    },
    async addToCart(productId, size, color) {
      const id = await userId();
      const { data: productRow, error: readError } = await supabase.from('products').select('*').eq('slug', productId).maybeSingle();
      if (readError || !productRow) fail(readError, 'That product is gone.');
      const product = mapShopProduct(productRow as Row);
      const mine = (await this.listCart()).filter((line) => line.userId === id);
      const result = addCartLine(mine, product, { userId: id, productId, size, color });
      if (!result.ok) throw new MovaError(result.error);
      await supabase.from('cart_items').delete().eq('user_id', id);
      const { error } = await supabase.from('cart_items').insert(result.lines.map((line) => ({ user_id: id, slug: line.productId, product_id: line.productId, size: line.size, color: line.color, qty: line.qty })));
      if (error) fail(error, 'Could not add that to the cart.');
      onMutate?.();
    },
    async getShop() {
      const [{ data: settings }, { data: categories, error }] = await Promise.all([
        supabase.from('shop_settings').select('*').eq('id', 1).maybeSingle(),
        supabase.from('shop_categories').select('*').order('sort'),
      ]);
      if (error) fail(error, 'Could not load the shop.');
      const row = (settings ?? {}) as Row;
      return {
        promo: text(row, 'promo') || 'Free shipping in Davao & Tagum over ₱1,500',
        headline: text(row, 'headline') || 'MOVE FURTHER TOGETHER',
        subline: text(row, 'subline') || 'Performance apparel and gear for every move, every sport, and every kind of adventure.',
        heroUrl: text(row, 'hero_url') || 'sample:shop-hero',
        categories: asRows(categories).map((item) => ({ id: text(item, 'id'), name: text(item, 'name'), imageUrl: text(item, 'image_url') })),
      } satisfies ShopFront;
    },
    async saveShop(patch) {
      const current = await this.getShop();
      const next = { ...current, ...patch, categories: patch.categories ?? current.categories };
      const { error } = await supabase.from('shop_settings').upsert({ id: 1, promo: next.promo, headline: next.headline, subline: next.subline, hero_url: next.heroUrl });
      if (error) fail(error, 'Could not save the shop.');
      if (patch.categories) {
        const { error: categoryError } = await supabase.from('shop_categories').upsert(next.categories.map((item, index) => ({ id: item.id, name: item.name, image_url: item.imageUrl, sort: index })));
        if (categoryError) fail(categoryError, 'Could not save the categories.');
      }
      onMutate?.();
      return next;
    },
    async setCategoryImage(categoryId, url) {
      const { error } = await supabase.from('shop_categories').update({ image_url: url }).eq('id', categoryId);
      if (error) fail(error, 'Could not update that category photo.');
      onMutate?.();
    },
    async listProducts() {
      const { data, error } = await supabase.from('products').select('*').order('name');
      if (error) fail(error, 'Could not load products.');
      return asRows(data).map(mapShopProduct);
    },
    async saveProduct(input) {
      const slug = input.id || input.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 32);
      const row = { slug, product_type: input.type, name: input.name, price_php: input.pricePhp, sizes: input.sizes, colors: input.colors, is_new: input.isNew, image_url: input.colors[0]?.imageUrl ?? null, category: input.category, stock: 0 };
      const query = input.id
        ? supabase.from('products').update(row).eq('slug', input.id).select('*').single()
        : supabase.from('products').insert(row).select('*').single();
      const { data, error } = await query;
      if (error || !data) fail(error, 'Could not save the product.');
      onMutate?.();
      return mapShopProduct(data as Row);
    },
    async deleteProduct(productId) {
      const { error } = await supabase.from('products').delete().eq('slug', productId);
      if (error) fail(error, 'Could not delete the product.');
      onMutate?.();
    },
    async plusStatus() {
      const id = await userId();
      const { data } = await supabase.from('subscriptions').select('status, until').eq('user_id', id).maybeSingle();
      const row = (data ?? {}) as Row;
      const active = text(row, 'status') === 'active' && new Date(text(row, 'until')).getTime() > Date.now();
      return { active, monthlyPhp: 99, code: active ? 'MOVAPLUS10' : null };
    },
    async startCheckout(input) {
      const { data, error } = await supabase.functions.invoke('checkout', { body: input });
      if (error) fail(error, 'Checkout did not start. With no payment keys the function should return a simulated draft.');
      return data as import('./moneyDemo').DemoPayment;
    },
    async payDemo(paymentId, channel) {
      const { data, error } = await supabase.functions.invoke('checkout', { body: { confirmDemo: true, paymentId, channel } });
      if (error) fail(error, 'Simulated payment was refused. Add PayMongo or Xendit keys only on the server.');
      onMutate?.();
      return data as { payment: import('./moneyDemo').DemoPayment; duplicate: boolean };
    },
    async listOrders() {
      const id = await userId();
      const { data, error } = await supabase.from('orders').select('*, lines:order_items(*)').eq('user_id', id).order('created_at', { ascending: false });
      if (error) fail(error, 'Could not load orders.');
      return asRows(data).map((row) => ({
        id: text(row, 'id'),
        userId: id,
        status: (text(row, 'status') || 'Paid') as 'Paid' | 'Packed' | 'Shipped' | 'Pickup',
        total: Number(row.total ?? 0),
        lines: asRows(row.lines).map((line) => ({
          productId: text(line, 'product_id') || text(line, 'slug'),
          name: text(line, 'name'),
          color: text(line, 'color'),
          size: text(line, 'size'),
          qty: Number(line.qty ?? 1),
          pricePhp: Number(line.price_php ?? 0),
        })),
        createdAt: text(row, 'created_at'),
        paymentId: text(row, 'payment_id'),
      }));
    },
    async advanceOrder() {
      throw new MovaError('Order status is updated by the shop, not from the app, once payments are live.');
    },
    async quote(input) {
      const { data, error } = await supabase.functions.invoke('checkout', { body: { ...input, quoteOnly: true } });
      if (error) fail(error, 'Could not price that.');
      return data as { label: string; subtotal: number; fee: number; total: number; simulated: true };
    },
    async setProductImage(slug, url, color) {
      const id = await userId();
      const stored = await uploadMedia(url, `product-${slug}-${color ?? 'main'}`, id);
      const { data } = await supabase.from('products').select('*').eq('slug', slug).maybeSingle();
      if (!data) throw new MovaError('That product is gone.');
      const product = mapShopProduct(data as Row);
      const colors = product.colors.map((item) => (item.name === (color ?? product.colors[0]?.name) ? { ...item, imageUrl: stored ?? url } : item));
      const { error } = await supabase.from('products').update({ colors, image_url: colors[0]?.imageUrl ?? stored ?? url }).eq('slug', slug);
      if (error) fail(error, 'Could not replace that photo.');
      onMutate?.();
    },
    async productImageOverride(slug) {
      const { data } = await supabase.from('products').select('image_url').eq('slug', slug).maybeSingle();
      return data ? text(data as Row, 'image_url') || null : null;
    },
    async setCommunityBanner(communityId, url) {
      const id = await userId();
      const stored = url ? await uploadMedia(url, `community-${communityId}`, id) : null;
      const { error } = await supabase.from('communities').update({ banner_url: stored ?? url }).eq('id', communityId);
      if (error) fail(error, 'Could not update the banner.');
      onMutate?.();
    },
  };

  async function hydrateCommunity(row: Row, myId: string | null): Promise<Community> {
    const id = text(row, 'id');
    const { count } = await supabase.from('community_members').select('user_id', { count: 'exact', head: true }).eq('community_id', id);
    let myRole: CommunityRole | null = null;
    if (myId) {
      const { data } = await supabase.from('community_members').select('role').eq('community_id', id).eq('user_id', myId).maybeSingle();
      if (data) myRole = text(data as Row, 'role') as CommunityRole;
    }
    return {
      id,
      name: text(row, 'name'),
      city: text(row, 'city') as City,
      sport: text(row, 'sport') as Sport,
      description: text(row, 'description'),
      bannerUrl: text(row, 'banner_url') || null,
      createdBy: text(row, 'created_by'),
      createdAt: text(row, 'created_at'),
      memberCount: count ?? 0,
      myRole,
    };
  }

  async function hydrateEvents(rows: Row[], myId: string | null): Promise<EventItem[]> {
    const ids = rows.map((row) => text(row, 'id')).filter(Boolean);
    const { data: counts } = ids.length
      ? await supabase.from('event_counts').select('*').in('event_id', ids)
      : { data: [] };
    const { data: mine } = myId && ids.length
      ? await supabase.from('event_rsvps').select('event_id, status, attendance_token').eq('user_id', myId).in('event_id', ids)
      : { data: [] };
    const countMap = new Map(asRows(counts).map((row) => [text(row, 'event_id'), row]));
    const mineMap = new Map(asRows(mine).map((row) => [text(row, 'event_id'), row]));
    return rows.map((row) => {
      const id = text(row, 'id');
      const count = countMap.get(id);
      const my = mineMap.get(id);
      const community = (row.community as Row) ?? null;
      const status = my ? text(my, 'status') : '';
      return {
        id,
        communityId: text(row, 'community_id') || null,
        hostId: text(row, 'host_id'),
        title: text(row, 'title'),
        sport: text(row, 'sport') as Sport,
        city: text(row, 'city') as City,
        description: text(row, 'description'),
        startsAt: text(row, 'starts_at'),
        timezone: text(row, 'timezone') || 'Asia/Manila',
        locationName: text(row, 'location_name'),
        address: text(row, 'address'),
        lat: typeof row.lat === 'number' ? row.lat : null,
        lng: typeof row.lng === 'number' ? row.lng : null,
        capacity: Number(row.capacity ?? 0),
        createdAt: text(row, 'created_at'),
        coverUrl: text(row, 'cover_url') || null,
        skillLevel: (text(row, 'skill_level') || 'all') as EventItem['skillLevel'],
        format: text(row, 'format') || 'social',
        pricePhp: typeof row.price_php === 'number' ? row.price_php : null,
        pricingType: (text(row, 'pricing_type') || 'free') as EventItem['pricingType'],
        durationMinutes: typeof row.duration_minutes === 'number' ? row.duration_minutes : null,
        host: authorFrom((row.host as Row) ?? null),
        goingCount: Number(count?.going_count ?? 0),
        waitlistCount: Number(count?.waitlist_count ?? 0),
        myStatus: status === 'going' || status === 'waitlist' || status === 'cancelled' ? status : null,
        myToken: status === 'going' && typeof my?.attendance_token === 'string' ? my.attendance_token : null,
        communityName: community ? text(community, 'name') : null,
        saved: false,
      };
    });
  }

  async function uploadMedia(url: string, postId: string, ownerId: string): Promise<string | null> {
    if (url.startsWith('http://') || url.startsWith('https://')) return url;
    if (!url.startsWith('data:')) return null;
    const match = url.match(/^data:(.+);base64,(.+)$/);
    if (!match) return null;
    const contentType = match[1] || 'image/jpeg';
    const bytes = decodeBase64(match[2] || '');
    const path = `${ownerId}/${postId}`;
    const { error } = await supabase.storage.from('post-media').upload(path, bytes, { contentType, upsert: true });
    if (error) throw new MovaError(error.message);
    const { data } = supabase.storage.from('post-media').getPublicUrl(path);
    return data.publicUrl;
  }

  return api;
}

function decodeBase64(value: string): Uint8Array {
  const binary = globalThis.atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return bytes;
}
