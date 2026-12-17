export const SPORTS = [
  'pickleball',
  'running',
  'hiking',
  'basketball',
  'zumba',
  'step_dance',
] as const;

export type Sport = (typeof SPORTS)[number];

export const CITIES = ['tagum', 'davao'] as const;
export type City = (typeof CITIES)[number];

export type Visibility = 'public' | 'members' | 'private';
export type CommunityRole = 'owner' | 'moderator' | 'member';
export type ReactionKind = 'cheer' | 'hype' | 'respect' | 'heart' | 'clap' | 'trophy';
export type SkillLevel = 'all' | 'beginner' | 'intermediate' | 'competitive';
export type PostKind = 'note' | 'activity' | 'invite';
export type AccountType = 'player' | 'court_owner';
export type ModerationStatus = 'visible' | 'hidden';
export type RsvpStatus = 'going' | 'waitlist' | 'cancelled';
export type ReportTarget = 'post' | 'comment' | 'event' | 'profile' | 'community' | 'message';
export type ReportStatus = 'open' | 'hidden' | 'dismissed';

export interface Profile {
  id: string;
  username: string;
  displayName: string;
  bio: string;
  city: City;
  sports: Sport[];
  avatarColor: string;
  avatarUrl: string | null;
  coverUrl: string | null;
  homeLat: number | null;
  homeLng: number | null;
  createdAt: string;
  visibility: Visibility;
  showCity: boolean;
  allowMessages: boolean;
  pushOptIn: boolean;
  expoPushToken: string | null;
  isDemo: boolean;
  isSteward: boolean;
  accountType: AccountType;
  deletedAt: string | null;
  /** Self-rated level per sport. Players set it themselves; MOVA never rates anyone. */
  skills: Partial<Record<Sport, Exclude<SkillLevel, 'all'>>>;
}

export interface Post {
  id: string;
  authorId: string;
  communityId: string | null;
  city: City;
  sport: Sport;
  body: string;
  kind: PostKind;
  distanceKm: number | null;
  durationMinutes: number | null;
  mapLat: number | null;
  mapLng: number | null;
  inviteAt: string | null;
  invitePlace: string | null;
  joinCount: number;
  joined: boolean;
  communityName: string | null;
  moderationStatus: ModerationStatus;
  createdAt: string;
  media: { id: string; url: string }[];
  author: Pick<Profile, 'id' | 'displayName' | 'username' | 'avatarColor' | 'isDemo' | 'city'> & { avatarUrl?: string | null };
  commentCount: number;
  reactions: Record<ReactionKind, number>;
  myReaction: ReactionKind | null;
}

export interface Comment {
  id: string;
  postId: string;
  authorId: string;
  body: string;
  createdAt: string;
  author: Post['author'];
}

export interface Community {
  id: string;
  name: string;
  city: City;
  sport: Sport;
  description: string;
  bannerUrl: string | null;
  createdBy: string;
  createdAt: string;
  memberCount: number;
  myRole: CommunityRole | null;
}

export interface Member {
  userId: string;
  role: CommunityRole;
  profile: Post['author'] & { displayName: string };
}

export interface EventItem {
  id: string;
  communityId: string | null;
  hostId: string;
  title: string;
  sport: Sport;
  city: City;
  description: string;
  startsAt: string;
  timezone: string;
  locationName: string;
  address: string;
  lat: number | null;
  lng: number | null;
  capacity: number;
  createdAt: string;
  coverUrl: string | null;
  skillLevel: SkillLevel;
  format: string;
  pricePhp: number | null;
  pricingType: import('./pricing').PricingType;
  durationMinutes: number | null;
  host: Post['author'];
  goingCount: number;
  waitlistCount: number;
  myStatus: RsvpStatus | null;
  myToken: string | null;
  communityName: string | null;
  saved: boolean;
}

export interface GalleryItem {
  id: string;
  ownerId: string;
  eventId: string | null;
  url: string;
  caption: string;
  category: string;
  createdAt: string;
  ownerName: string;
}

export interface RsvpPerson {
  userId: string;
  displayName: string;
  username: string;
  status: 'going' | 'waitlist';
  waitlistPosition: number | null;
  checkedIn: boolean;
}

export interface BoardRow {
  userId: string;
  displayName: string;
  username: string;
  sport: Sport;
  city: City;
  sessions: number;
  kind: 'attendance';
  demo: boolean;
}

export interface AppNotification {
  id: string;
  userId: string;
  type: string;
  title: string;
  body: string;
  readAt: string | null;
  createdAt: string;
  idempotencyKey: string;
}

export interface Note {
  id: string;
  senderId: string;
  recipientId: string;
  body: string;
  readAt: string | null;
  createdAt: string;
  senderName: string;
  recipientName: string;
}

export type ChatKind = 'direct' | 'event' | 'group';

export interface ChatSummary {
  /** Null for a session or group chat nobody has opened yet. Open it with openEventChat or openGroupChat. */
  id: string | null;
  kind: ChatKind;
  /** The event id for a session chat, the community id for a group chat, null for a direct chat. */
  refId: string | null;
  /** The other person's name for a direct chat, the session title, or the group name. */
  title: string;
  sport: Sport | null;
  /** The other person in a direct chat. */
  other: Post['author'] | null;
  lastMessage: { body: string; senderId: string; senderName: string; mine: boolean } | null;
  lastActivityAt: string;
  unread: number;
  memberCount: number;
}

export interface ChatThread extends ChatSummary {
  id: string;
  /** A direct chat where one person blocked the other. Nobody can read or send. */
  blocked: boolean;
}

export interface ChatMessage {
  id: string;
  threadId: string;
  senderId: string;
  body: string;
  createdAt: string;
  mine: boolean;
  sender: Post['author'];
}

export interface Report {
  id: string;
  reporterId: string;
  targetType: ReportTarget;
  targetId: string;
  reason: string;
  details: string;
  status: ReportStatus;
  createdAt: string;
  reporterName: string;
}

export interface FeedFilter {
  city: City | 'all';
  sport: Sport | 'all';
  followingOnly: boolean;
}

export interface CreatePostInput {
  city: City;
  sport: Sport;
  body: string;
  communityId: string | null;
  mediaUrl: string | null;
  kind?: PostKind;
  distanceKm?: number | null;
  durationMinutes?: number | null;
  mapLat?: number | null;
  mapLng?: number | null;
  inviteAt?: string | null;
  invitePlace?: string | null;
}

export interface CreateEventInput {
  title: string;
  sport: Sport;
  city: City;
  description: string;
  startsAt: string;
  timezone: string;
  locationName: string;
  address: string;
  lat: number | null;
  lng: number | null;
  capacity: number;
  communityId: string | null;
  coverUrl?: string | null;
  skillLevel?: SkillLevel;
  format?: string;
  pricePhp?: number | null;
  pricingType?: import('./pricing').PricingType;
  durationMinutes?: number | null;
}

export interface CreateCommunityInput {
  name: string;
  city: City;
  sport: Sport;
  description: string;
}

export interface ProfilePatch {
  displayName?: string;
  username?: string;
  bio?: string;
  city?: City;
  sports?: Sport[];
  visibility?: Visibility;
  showCity?: boolean;
  allowMessages?: boolean;
  pushOptIn?: boolean;
  expoPushToken?: string | null;
  avatarUrl?: string | null;
  coverUrl?: string | null;
  homeLat?: number | null;
  homeLng?: number | null;
  skills?: Partial<Record<Sport, Exclude<SkillLevel, 'all'>>>;
}

export interface SignUpInput {
  email: string;
  password: string;
  displayName: string;
  username: string;
  city: City;
  accountType?: AccountType;
}

/** What a partner card shows about another player in the viewer's eyes. */
export type PartnerInviteState = 'none' | 'sent' | 'received' | 'matched' | 'declined';

/** My own partner-matching settings. Only I can read them; the area never reaches anyone else. */
export interface PartnerSettings {
  looking: boolean;
  city: City;
  /** An area code from src/domain/areas.ts, or null before I pick one. */
  area: string | null;
  sports: Sport[];
  note: string;
  updatedAt: string | null;
  /** When I can next pick a new area, or null if I can now. Changing area is limited so nobody can work out where others are. */
  areaLockedUntil: string | null;
}

export type PartnerSettingsInput = Omit<PartnerSettings, 'updatedAt' | 'areaLockedUntil'>;

export interface PartnerFilter {
  sport: Sport | 'all';
  fitsMyLevel: boolean;
  /** Within this many km, by the rounded distance. */
  maxKm: number;
}

/** Public fields of a player who is looking for partners. Never an area or coordinates. */
export interface PartnerPerson {
  id: string;
  displayName: string;
  username: string;
  avatarColor: string;
  avatarUrl: string | null;
  city: City;
  /** The sports they are looking for partners in. */
  sports: Sport[];
  skills: Partial<Record<Sport, Exclude<SkillLevel, 'all'>>>;
  note: string;
}

export interface PartnerCard extends PartnerPerson {
  /** Rounded distance between area centres: 0 means under 1 km. */
  km: number;
  distanceLabel: string;
  /** Radar ring, 0 is the closest. */
  band: number;
  /** Degrees on the radar, from a hash of the two ids. Not a real direction. */
  angle: number;
  invite: PartnerInviteState;
}

export interface PartnerInvite {
  person: PartnerPerson;
  /** Rounded distance label, or null when either of us has no area set. */
  distanceLabel: string | null;
  createdAt: string;
}
