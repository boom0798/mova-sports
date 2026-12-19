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
export type GroupKind = 'club' | 'team' | 'organization';
export type JoinPolicy = 'open' | 'request';
export type PostKind = 'note' | 'activity' | 'invite';
export type AccountType = 'player' | 'court_owner';
export type ModerationStatus = 'visible' | 'hidden';
export type RsvpStatus = 'going' | 'waitlist' | 'cancelled';
export type ReportTarget = 'post' | 'comment' | 'event' | 'profile' | 'community';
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
  /** Where to meet on an invite (pick-up point, start zone, court). On other posts, an optional location. */
  invitePlace: string | null;
  /** Where a hike or run goes: the trail or the route. */
  inviteDestination: string | null;
  /** Most people who can join an invite. Null means no limit. */
  spotLimit: number | null;
  /** Downpayment a player pays to secure a spot. MOVA keeps 10% of it. */
  downpaymentPhp: number | null;
  joinCount: number;
  joined: boolean;
  communityName: string | null;
  moderationStatus: ModerationStatus;
  createdAt: string;
  media: { id: string; url: string; framing?: import('./framing').PhotoFraming | null }[];
  author: Pick<Profile, 'id' | 'displayName' | 'username' | 'avatarColor' | 'isDemo' | 'city'> & { avatarUrl?: string | null; coverUrl?: string | null };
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
  /** Where the group usually meets: the usual pick-up point, start, court or venue. */
  homeBase: string | null;
  /** When the group usually meets, in the organizer's words, like "Saturdays, 5:00 AM". */
  schedule: string | null;
  /** Who the group suits. */
  level: SkillLevel;
  /** A club anyone into the sport can join, a team with a roster, or an organization like a company or school. */
  kind: GroupKind;
  /** Open groups take anyone. Request groups have an owner or moderator approve each person. */
  joinPolicy: JoinPolicy;
  /** True when the viewer has asked to join and is waiting for an answer. */
  requested: boolean;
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
  mediaFraming?: import('./framing').PhotoFraming | null;
  kind?: PostKind;
  distanceKm?: number | null;
  durationMinutes?: number | null;
  mapLat?: number | null;
  mapLng?: number | null;
  inviteAt?: string | null;
  invitePlace?: string | null;
  inviteDestination?: string | null;
  spotLimit?: number | null;
  downpaymentPhp?: number | null;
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
  homeBase?: string | null;
  schedule?: string | null;
  level?: SkillLevel;
  bannerUrl?: string | null;
  kind?: GroupKind;
  joinPolicy?: JoinPolicy;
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
}

export interface SignUpInput {
  email: string;
  password: string;
  displayName: string;
  username: string;
  city: City;
  accountType?: AccountType;
}
