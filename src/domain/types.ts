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
  /** Sessions made together as one weekly series share this id. */
  seriesId: string | null;
  /** 1 for the first week of a series. */
  seriesIndex: number | null;
  /** How many sessions the series has now. */
  seriesCount: number | null;
  /** True while the host has not picked a date. startsAt then holds a stand-in (end of the target week) that is never shown. */
  dateTbd: boolean;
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
  /** Make one session a week for this many weeks (1 to 12). Leave out for a single session. */
  repeatWeeks?: number | null;
  /** The date is still to be decided. startsAt is then the end of the target week (see tbdPlaceholder). */
  dateTbd?: boolean;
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
}

export interface SignUpInput {
  email: string;
  password: string;
  displayName: string;
  username: string;
  city: City;
  accountType?: AccountType;
}
