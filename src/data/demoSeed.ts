import { addDay, courtToday, slotStart } from '../domain/courts';
import { addDays } from '../domain/time';
import { emptyMoney } from './moneyDemo';
import type { City, CommunityRole, Profile, ReactionKind, Report, Sport } from '../domain/types';
import type { RsvpRow } from '../domain/rsvp';
import type { InviteRow } from '../domain/partners';

export interface DemoAccount {
  email: string;
  password: string;
  userId: string;
}

export interface DemoCommunity {
  id: string;
  name: string;
  city: City;
  sport: Sport;
  description: string;
  bannerUrl?: string | null;
  createdBy: string;
  createdAt: string;
}

export interface DemoMember {
  communityId: string;
  userId: string;
  role: CommunityRole;
}

export interface DemoPost {
  id: string;
  authorId: string;
  communityId: string | null;
  city: City;
  sport: Sport;
  body: string;
  moderationStatus: 'visible' | 'hidden';
  createdAt: string;
  media: { id: string; url: string }[];
  kind?: 'note' | 'activity' | 'invite';
  inviteAt?: string | null;
  invitePlace?: string | null;
  distanceKm?: number | null;
  durationMinutes?: number | null;
  mapLat?: number | null;
  mapLng?: number | null;
}

export interface DemoComment {
  id: string;
  postId: string;
  authorId: string;
  body: string;
  createdAt: string;
}

export interface DemoReaction {
  postId: string;
  userId: string;
  kind: ReactionKind;
}

export interface DemoEvent {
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
  coverUrl?: string | null;
  skillLevel?: 'all' | 'beginner' | 'intermediate' | 'competitive';
  format?: string;
  pricePhp?: number | null;
  pricingType?: 'free' | 'per_hour' | 'per_person' | 'entrance';
  durationMinutes?: number | null;
}

export interface DemoGallery {
  id: string;
  ownerId: string;
  eventId: string | null;
  url: string;
  caption: string;
  category: string;
  createdAt: string;
}

export interface DemoAttendance {
  eventId: string;
  userId: string;
  checkedInAt: string;
  checkedInBy: string;
}

export interface DemoNotification {
  id: string;
  userId: string;
  type: string;
  title: string;
  body: string;
  readAt: string | null;
  createdAt: string;
  idempotencyKey: string;
}

export interface DemoNote {
  id: string;
  senderId: string;
  recipientId: string;
  body: string;
  readAt: string | null;
  createdAt: string;
}

export interface DemoChatThread {
  id: string;
  kind: 'direct' | 'event' | 'group';
  eventId: string | null;
  communityId: string | null;
  /** Direct chats only: the two players. Direct chats exist only after two players match. */
  participantIds: string[];
  createdAt: string;
}

export interface DemoChatMessage {
  id: string;
  threadId: string;
  senderId: string;
  body: string;
  hidden: boolean;
  createdAt: string;
}

export interface DemoChatRead {
  threadId: string;
  userId: string;
  lastReadAt: string;
}

/** A player's partner-matching settings. The area stays inside the store; cards never carry it. */
export interface DemoPartnerSettings {
  userId: string;
  looking: boolean;
  city: City;
  area: string | null;
  sports: Sport[];
  note: string;
  updatedAt: string;
}

export interface DemoAreaChange {
  userId: string;
  area: string;
  changedAt: string;
}

export interface DemoDb {
  version: 7;
  nonce: number;
  sessionUserId: string | null;
  accounts: DemoAccount[];
  profiles: Profile[];
  follows: { followerId: string; followeeId: string }[];
  blocks: { blockerId: string; blockedId: string }[];
  communities: DemoCommunity[];
  members: DemoMember[];
  posts: DemoPost[];
  comments: DemoComment[];
  reactions: DemoReaction[];
  events: DemoEvent[];
  rsvps: RsvpRow[];
  attendance: DemoAttendance[];
  notifications: DemoNotification[];
  notes: DemoNote[];
  reports: Report[];
  saves: { userId: string; eventId: string }[];
  gallery: DemoGallery[];
  venues: import('./moneyDemo').DemoVenue[];
  races: import('./moneyDemo').DemoRace[];
  tiers: import('./moneyDemo').DemoTier[];
  tickets: import('./moneyDemo').DemoTicket[];
  payments: import('./moneyDemo').DemoPayment[];
  orders: import('./moneyDemo').DemoOrder[];
  cart: import('./moneyDemo').DemoCartLine[];
  subscriptions: import('./moneyDemo').DemoSubscription[];
  productImages: Record<string, string>;
  shopProducts: import('./moneyDemo').ShopProduct[];
  shop: import('./moneyDemo').ShopFront;
  venueBookings: import('./moneyDemo').DemoVenueBooking[];
  postJoins: { postId: string; userId: string }[];
  chatThreads: DemoChatThread[];
  chatMessages: DemoChatMessage[];
  chatReads: DemoChatRead[];
  partnerSettings: DemoPartnerSettings[];
  partnerInvites: InviteRow[];
  /** Every new area pick, kept even when settings are removed, so the weekly limit holds. */
  partnerAreaLog: DemoAreaChange[];
}

function person(input: {
  id: string;
  username: string;
  displayName: string;
  city: City;
  sports: Sport[];
  color: string;
  bio: string;
  visibility?: Profile['visibility'];
  steward?: boolean;
  courtOwner?: boolean;
  skills?: Profile['skills'];
}): Profile {
  return {
    id: input.id,
    username: input.username,
    displayName: input.displayName,
    bio: input.bio,
    city: input.city,
    sports: input.sports,
    avatarColor: input.color,
    avatarUrl: null,
    coverUrl: null,
    homeLat: null,
    homeLng: null,
    createdAt: '2024-06-01T00:00:00.000Z',
    visibility: input.visibility ?? 'public',
    showCity: true,
    allowMessages: true,
    pushOptIn: false,
    expoPushToken: null,
    isDemo: true,
    isSteward: input.steward ?? false,
    accountType: input.courtOwner ? 'court_owner' : 'player',
    deletedAt: null,
    skills: input.skills ?? {},
  };
}

export function buildDemo(now = new Date()): DemoDb {
  const profiles: Profile[] = [
    person({
      id: 'demo-maya',
      username: 'maya_santos',
      displayName: 'Maya Santos',
      city: 'davao',
      sports: ['pickleball', 'running'],
      skills: { pickleball: 'intermediate', running: 'beginner' },
      color: '#BEE639',
      bio: 'Demo player. Organizes the Saturday dink at People\'s Park and jogs the coastal road when the courts are full.',
    }),
    person({
      id: 'demo-paolo',
      username: 'paolo_reyes',
      displayName: 'Paolo Reyes',
      city: 'tagum',
      sports: ['basketball', 'running'],
      skills: { basketball: 'competitive', running: 'intermediate' },
      color: '#E7F2B0',
      bio: 'Demo player. Opens the gym in Tagum on weeknights and joins the plaza run when he can.',
    }),
    person({
      id: 'demo-liza',
      username: 'liza_cruz',
      displayName: 'Liza Cruz',
      city: 'davao',
      sports: ['zumba', 'step_dance'],
      color: '#F2C14E',
      bio: 'Demo player. Leads riverside Zumba and dances with the Tagum step circle on Fridays.',
    }),
    person({
      id: 'demo-kenji',
      username: 'kenji_uy',
      displayName: 'Kenji Uy',
      city: 'davao',
      sports: ['hiking'],
      color: '#9AD0C2',
      bio: 'Demo player. City steward in this sample. Plans day hikes and keeps the report queue moving.',
      steward: true,
    }),
    person({
      id: 'demo-amina',
      username: 'amina_dc',
      displayName: 'Amina Dela Cruz',
      city: 'tagum',
      sports: ['running'],
      color: '#D7E38A',
      bio: 'Demo player. Keeps a private profile. Her sessions stay off public boards.',
      visibility: 'private',
    }),
    person({
      id: 'demo-rico',
      username: 'rico_blog',
      displayName: 'Rico Blogger',
      city: 'davao',
      sports: ['running'],
      color: '#C8D6A0',
      bio: 'Demo player. Sample account used to show reporting. Not a real promoter.',
    }),
    person({
      id: 'demo-nilo',
      username: 'nilo_ramos',
      displayName: 'Nilo Ramos',
      city: 'davao',
      sports: ['pickleball'],
      skills: { pickleball: 'beginner' },
      color: '#8FB327',
      bio: 'Demo player. Recreational pickleball, still learning the kitchen line.',
    }),
    person({
      id: 'demo-bea',
      username: 'bea_ong',
      displayName: 'Bea Ong',
      city: 'tagum',
      sports: ['step_dance', 'pickleball'],
      skills: { step_dance: 'intermediate', pickleball: 'beginner' },
      color: '#F5F7F2',
      bio: 'Demo player. Splits weekends between step practice and a social dink.',
    }),
    person({
      id: 'demo-carlo',
      username: 'carlo_tan',
      displayName: 'Carlo Tan',
      city: 'tagum',
      sports: ['basketball'],
      skills: { basketball: 'competitive' },
      color: '#B7C98A',
      bio: 'Demo player. Runs the half-court games and brings the pump.',
    }),
    person({
      id: 'demo-faith',
      username: 'faith_lim',
      displayName: 'Faith Lim',
      city: 'davao',
      sports: ['hiking', 'pickleball'],
      skills: { hiking: 'beginner', pickleball: 'beginner' },
      color: '#DDE8B0',
      bio: 'Demo player. New to the trails, happy to sweep the back of the group.',
    }),
    person({
      id: 'demo-omar',
      username: 'omar_said',
      displayName: 'Omar Said',
      city: 'davao',
      sports: ['pickleball', 'running'],
      skills: { pickleball: 'intermediate', running: 'intermediate' },
      color: '#C9E86A',
      bio: 'Demo player. Plays left side and stays for coffee after.',
    }),
    person({
      id: 'demo-jen',
      username: 'jen_bautista',
      displayName: 'Jen Bautista',
      city: 'davao',
      sports: ['zumba'],
      color: '#E4F0A8',
      bio: 'Demo player. Never misses riverside Zumba if the covered court is open.',
    }),
    person({
      id: 'demo-joy',
      username: 'joy_mendoza',
      displayName: 'Joy Mendoza',
      city: 'tagum',
      sports: ['running', 'hiking'],
      skills: { running: 'intermediate', hiking: 'beginner' },
      color: '#CFEFA0',
      bio: 'Demo player. Slow morning runs and weekend trails. Always looking for company.',
    }),
    person({
      id: 'demo-migs',
      username: 'migs_alvarez',
      displayName: 'Migs Alvarez',
      city: 'tagum',
      sports: ['pickleball', 'basketball'],
      skills: { pickleball: 'intermediate', basketball: 'beginner' },
      color: '#E9F7D2',
      bio: 'Demo player. Started pickleball this year and now brings spare paddles for first-timers.',
    }),
    person({
      id: 'demo-rosa',
      username: 'rosa_courts',
      displayName: 'Rosa Lim',
      city: 'tagum',
      sports: ['pickleball', 'basketball'],
      skills: { basketball: 'intermediate', pickleball: 'intermediate' },
      color: '#DDF3BC',
      bio: 'Demo court owner. Runs two sample venues in Tagum and manages their bookings here.',
      courtOwner: true,
    }),
  ];

  profiles[0]!.pushOptIn = true;
  profiles[0]!.expoPushToken = 'ExpoPushToken[demo-maya]';
  profiles[0]!.avatarUrl = 'sample:maya';
  profiles[0]!.coverUrl = 'sample:park';
  profiles[0]!.homeLat = 7.0656;
  profiles[0]!.homeLng = 125.6081;
  profiles[1]!.avatarUrl = 'sample:paolo';
  profiles[1]!.coverUrl = 'sample:run';
  profiles[1]!.homeLat = 7.4475;
  profiles[1]!.homeLng = 125.8078;

  const accounts: DemoAccount[] = profiles.map((profile) => ({
    email: `${profile.username}@demo.mova.app`,
    password: 'demomova1',
    userId: profile.id,
  }));

  const communities: DemoCommunity[] = [
    {
      id: 'com-davao-pb',
      name: 'Davao Sunrise Pickleball',
      city: 'davao',
      sport: 'pickleball',
      description: 'Social doubles at People\'s Park. Beginners rotate in. Bring a paddle if you have one — a few loaners go first to new players.',
      createdBy: 'demo-maya',
      createdAt: addDays(now, -80, 8, 0),
      bannerUrl: 'sample:court',
    },
    {
      id: 'com-tagum-run',
      name: 'Tagum Night Runs',
      city: 'tagum',
      sport: 'running',
      description: 'Easy loops from the city plaza after the heat drops. No pace requirement. Walkers stay with the group.',
      createdBy: 'demo-paolo',
      createdAt: addDays(now, -60, 8, 0),
      bannerUrl: 'sample:run',
    },
    {
      id: 'com-apo',
      name: 'Mt. Apo Day Hikers',
      city: 'davao',
      sport: 'hiking',
      description: 'Day hikes and trail familiarization around Davao. Sample community — permits and guides for the real mountain are separate from MOVA.',
      createdBy: 'demo-kenji',
      createdAt: addDays(now, -50, 8, 0),
      bannerUrl: 'sample:hike',
    },
    {
      id: 'com-gym',
      name: 'Davao Open Gym',
      city: 'davao',
      sport: 'basketball',
      description: 'Pickup runs. Call your own fouls. If the covered court is taken we move to the outdoor side.',
      createdBy: 'demo-carlo',
      createdAt: addDays(now, -40, 8, 0),
    },
    {
      id: 'com-zumba',
      name: 'Riverside Zumba Davao',
      city: 'davao',
      sport: 'zumba',
      description: 'Weekday sessions on the covered court by the river. Shoes you can sweat in. First-timers stand on the left.',
      createdBy: 'demo-liza',
      createdAt: addDays(now, -30, 8, 0),
    },
    {
      id: 'com-step',
      name: 'Tagum Step Dance Circle',
      city: 'tagum',
      sport: 'step_dance',
      description: 'Weekly step practice. We teach the sequence once, then run it with the music.',
      createdBy: 'demo-liza',
      createdAt: addDays(now, -20, 8, 0),
    },
    {
      id: 'com-tagum-pb',
      name: 'Tagum Pickleball Social',
      city: 'tagum',
      sport: 'pickleball',
      description: 'Beginner-friendly doubles in Tagum. We lend paddles, explain the kitchen line, and rotate partners so nobody sits out.',
      createdBy: 'demo-migs',
      createdAt: addDays(now, -18, 8, 0),
      bannerUrl: 'sample:court',
    },
    {
      id: 'com-tagum-hike',
      name: 'Tagum Weekend Hikers',
      city: 'tagum',
      sport: 'hiking',
      description: 'Short morning hikes within an hour of Tagum. Sample group. We share rides and turn back together.',
      createdBy: 'demo-joy',
      createdAt: addDays(now, -15, 8, 0),
      bannerUrl: 'sample:hike',
    },
    {
      id: 'com-tagum-hoops',
      name: 'Tagum Hoops Night',
      city: 'tagum',
      sport: 'basketball',
      description: 'Weeknight pickup games. Mixed levels, call your own fouls, winners stay for one more.',
      createdBy: 'demo-carlo',
      createdAt: addDays(now, -12, 8, 0),
      bannerUrl: 'sample:ball',
    },
  ];

  const members: DemoMember[] = [
    { communityId: 'com-davao-pb', userId: 'demo-maya', role: 'owner' },
    { communityId: 'com-davao-pb', userId: 'demo-liza', role: 'moderator' },
    { communityId: 'com-davao-pb', userId: 'demo-nilo', role: 'member' },
    { communityId: 'com-davao-pb', userId: 'demo-bea', role: 'member' },
    { communityId: 'com-davao-pb', userId: 'demo-omar', role: 'member' },
    { communityId: 'com-davao-pb', userId: 'demo-faith', role: 'member' },
    { communityId: 'com-davao-pb', userId: 'demo-jen', role: 'member' },
    { communityId: 'com-davao-pb', userId: 'demo-carlo', role: 'member' },
    { communityId: 'com-tagum-run', userId: 'demo-paolo', role: 'owner' },
    { communityId: 'com-tagum-run', userId: 'demo-amina', role: 'member' },
    { communityId: 'com-tagum-run', userId: 'demo-bea', role: 'member' },
    { communityId: 'com-apo', userId: 'demo-kenji', role: 'owner' },
    { communityId: 'com-apo', userId: 'demo-faith', role: 'member' },
    { communityId: 'com-gym', userId: 'demo-carlo', role: 'owner' },
    { communityId: 'com-gym', userId: 'demo-paolo', role: 'moderator' },
    { communityId: 'com-zumba', userId: 'demo-liza', role: 'owner' },
    { communityId: 'com-zumba', userId: 'demo-jen', role: 'moderator' },
    { communityId: 'com-step', userId: 'demo-liza', role: 'owner' },
    { communityId: 'com-step', userId: 'demo-bea', role: 'member' },
    { communityId: 'com-tagum-run', userId: 'demo-joy', role: 'member' },
    { communityId: 'com-tagum-pb', userId: 'demo-migs', role: 'owner' },
    { communityId: 'com-tagum-pb', userId: 'demo-bea', role: 'member' },
    { communityId: 'com-tagum-hike', userId: 'demo-joy', role: 'owner' },
    { communityId: 'com-tagum-hike', userId: 'demo-amina', role: 'member' },
    { communityId: 'com-tagum-hoops', userId: 'demo-carlo', role: 'owner' },
    { communityId: 'com-tagum-hoops', userId: 'demo-paolo', role: 'member' },
    { communityId: 'com-tagum-hoops', userId: 'demo-migs', role: 'member' },
  ];

  const posts: DemoPost[] = [
    {
      id: 'post-dink',
      authorId: 'demo-maya',
      communityId: 'com-davao-pb',
      city: 'davao',
      sport: 'pickleball',
      body: 'Courts 2 and 3 at People\'s Park are ours after 6. Extra balls are in the green bag. New players, come anyway — we rotate partners every game.',
      moderationStatus: 'visible',
      createdAt: addDays(now, -1, 18, 10),
      media: [{ id: 'media-dink', url: '' }],
    },
    {
      id: 'post-run',
      authorId: 'demo-paolo',
      communityId: 'com-tagum-run',
      city: 'tagum',
      sport: 'running',
      body: 'Tonight is an easy 5K from the plaza. We leave the clock at home. If you need to walk a stretch, stay on the inside so the group can see you.',
      moderationStatus: 'visible',
      createdAt: addDays(now, -1, 12, 5),
      media: [],
    },
    {
      id: 'post-zumba',
      authorId: 'demo-liza',
      communityId: 'com-zumba',
      city: 'davao',
      sport: 'zumba',
      body: 'Riverside covered court tomorrow. The floor is slick if it rains — I will tape the playlist down to the songs that keep us in one place.',
      moderationStatus: 'visible',
      createdAt: addDays(now, -2, 9, 30),
      media: [],
    },
    {
      id: 'post-hike',
      authorId: 'demo-kenji',
      communityId: 'com-apo',
      city: 'davao',
      sport: 'hiking',
      body: 'Eden day hike is a sampler, not a summit push. Two liters of water, a hat, and tell someone your ride home. We turn around at noon regardless of photos.',
      moderationStatus: 'visible',
      createdAt: addDays(now, -3, 7, 15),
      media: [],
    },
    {
      id: 'post-gym',
      authorId: 'demo-carlo',
      communityId: 'com-gym',
      city: 'davao',
      sport: 'basketball',
      body: 'Open gym moved under the covered side. Full court if twelve show, half court if we are short. Bring a light and dark shirt.',
      moderationStatus: 'visible',
      createdAt: addDays(now, -2, 16, 40),
      media: [],
    },
    {
      id: 'post-step',
      authorId: 'demo-bea',
      communityId: 'com-step',
      city: 'tagum',
      sport: 'step_dance',
      body: 'Step circle this week: we are repeating last week\'s eight-count before adding the turn. Come even if you missed it — the first fifteen minutes are the walkthrough.',
      moderationStatus: 'visible',
      createdAt: addDays(now, -4, 20, 0),
      media: [],
    },
    {
      id: 'post-activity-maya',
      authorId: 'demo-maya',
      communityId: null,
      city: 'davao',
      sport: 'running',
      body: 'Easy coastal loop before the courts opened. Sample activity, not a timed race.',
      moderationStatus: 'visible',
      createdAt: addDays(now, -1, 6, 10),
      media: [{ id: 'media-run', url: 'sample:run' }],
      kind: 'activity',
      distanceKm: 5.2,
      durationMinutes: 34,
      mapLat: 7.0656,
      mapLng: 125.6081,
    },
    {
      id: 'post-activity-kenji',
      authorId: 'demo-kenji',
      communityId: 'com-apo',
      city: 'davao',
      sport: 'hiking',
      body: 'Short ridge walk. The pin is the trailhead we typed in, not a GPS track.',
      moderationStatus: 'visible',
      createdAt: addDays(now, -2, 15, 0),
      media: [{ id: 'media-hike', url: 'sample:hike' }, { id: 'media-park', url: 'sample:park' }],
      kind: 'activity',
      distanceKm: 8.4,
      durationMinutes: 150,
      mapLat: 7.0464,
      mapLng: 125.4412,
    },
    {
      id: 'post-invite-run',
      authorId: 'demo-joy',
      communityId: null,
      city: 'tagum',
      sport: 'running',
      body: 'Anyone up for a short run tomorrow morning? 3K around the plaza at talking pace. If you have never run with other people, this is the one to try. I am slow too.',
      moderationStatus: 'visible',
      createdAt: new Date(now.getTime() - 2 * 60 * 60 * 1000).toISOString(),
      media: [{ id: 'media-invite-run', url: 'sample:run' }],
      kind: 'invite',
      inviteAt: addDays(now, 1, 5, 30),
      invitePlace: 'Tagum City Plaza, flagpole side',
    },
    {
      id: 'post-club-run',
      authorId: 'demo-paolo',
      communityId: 'com-tagum-run',
      city: 'tagum',
      sport: 'running',
      body: 'Tagum Night Runs is looking for new runners. No pace requirement and nobody gets dropped. Join the club page to see the weekly route, then just show up at the plaza.',
      moderationStatus: 'visible',
      createdAt: addDays(now, -1, 20, 15),
      media: [],
    },
    {
      id: 'post-hike-joiners',
      authorId: 'demo-joy',
      communityId: 'com-tagum-hike',
      city: 'tagum',
      sport: 'hiking',
      body: 'Looking for four more joiners for a morning ridge hike. About three hours on the trail, shared ride from Tagum, back before lunch. Sample plan, so check the event page for the fee.',
      moderationStatus: 'visible',
      createdAt: addDays(now, -1, 9, 45),
      media: [{ id: 'media-hike-joiners', url: 'sample:hike' }],
      kind: 'invite',
      inviteAt: addDays(now, 5, 5, 0),
      invitePlace: 'Tagum Overland Terminal, main gate',
    },
    {
      id: 'post-pb-tagum',
      authorId: 'demo-migs',
      communityId: 'com-tagum-pb',
      city: 'tagum',
      sport: 'pickleball',
      body: 'Two courts at the Pickle Yard were open all evening. Four first-timers held a rally of twelve by the end. Spare paddles are in my bag again on social night.',
      moderationStatus: 'visible',
      createdAt: addDays(now, -2, 21, 5),
      media: [{ id: 'media-pb-tagum', url: 'sample:court' }],
    },
    {
      id: 'post-hoops',
      authorId: 'demo-carlo',
      communityId: 'com-tagum-hoops',
      city: 'tagum',
      sport: 'basketball',
      body: 'We were one short for full court last night. If you can play any position, including standing in the corner, come to the open run.',
      moderationStatus: 'visible',
      createdAt: addDays(now, -1, 22, 30),
      media: [{ id: 'media-hoops', url: 'sample:ball' }],
    },
    {
      id: 'post-private',
      authorId: 'demo-amina',
      communityId: 'com-tagum-run',
      city: 'tagum',
      sport: 'running',
      body: 'Demo-only note from a private profile. Other players should not see this in the city feed.',
      moderationStatus: 'visible',
      createdAt: addDays(now, -1, 6, 0),
      media: [],
    },
    {
      id: 'post-spam',
      authorId: 'demo-rico',
      communityId: 'com-davao-pb',
      city: 'davao',
      sport: 'pickleball',
      body: '[DEMO] Sample spam post so the report queue is not empty. This is not a real offer.',
      moderationStatus: 'visible',
      createdAt: addDays(now, -1, 11, 0),
      media: [],
    },
  ];

  const comments: DemoComment[] = [
    {
      id: 'cmt-1',
      postId: 'post-dink',
      authorId: 'demo-nilo',
      body: 'I can bring two loaner paddles.',
      createdAt: addDays(now, -1, 18, 40),
    },
    {
      id: 'cmt-2',
      postId: 'post-dink',
      authorId: 'demo-omar',
      body: 'Saving a spot for a friend who has never played. We will take the first open court.',
      createdAt: addDays(now, -1, 19, 5),
    },
    {
      id: 'cmt-3',
      postId: 'post-hike',
      authorId: 'demo-faith',
      body: 'I will be at the back. Please count heads at the turnaround.',
      createdAt: addDays(now, -3, 8, 0),
    },
  ];

  const reactions: DemoReaction[] = [
    { postId: 'post-dink', userId: 'demo-liza', kind: 'cheer' },
    { postId: 'post-dink', userId: 'demo-omar', kind: 'hype' },
    { postId: 'post-dink', userId: 'demo-nilo', kind: 'cheer' },
    { postId: 'post-run', userId: 'demo-bea', kind: 'respect' },
    { postId: 'post-zumba', userId: 'demo-jen', kind: 'hype' },
    { postId: 'post-hike', userId: 'demo-faith', kind: 'respect' },
    { postId: 'post-activity-maya', userId: 'demo-paolo', kind: 'heart' },
    { postId: 'post-activity-maya', userId: 'demo-liza', kind: 'clap' },
    { postId: 'post-activity-kenji', userId: 'demo-faith', kind: 'trophy' },
    { postId: 'post-invite-run', userId: 'demo-bea', kind: 'cheer' },
    { postId: 'post-invite-run', userId: 'demo-paolo', kind: 'heart' },
    { postId: 'post-club-run', userId: 'demo-joy', kind: 'clap' },
    { postId: 'post-pb-tagum', userId: 'demo-bea', kind: 'hype' },
    { postId: 'post-hoops', userId: 'demo-migs', kind: 'cheer' },
  ];

  const events: DemoEvent[] = [
    {
      id: 'evt-dink',
      communityId: 'com-davao-pb',
      hostId: 'demo-maya',
      title: 'Sunrise dink social',
      sport: 'pickleball',
      city: 'davao',
      description: 'Social doubles. We stop when the sun is fully up or when the regulars need the court, whichever comes first.',
      startsAt: addDays(now, 2, 6, 30),
      timezone: 'Asia/Manila',
      locationName: 'People\'s Park courts',
      address: 'People\'s Park, Davao City',
      lat: 7.0656,
      lng: 125.6081,
      capacity: 8,
      createdAt: addDays(now, -5, 9, 0),
      coverUrl: 'sample:court',
      skillLevel: 'beginner',
      format: 'doubles',
      pricePhp: null,
      durationMinutes: 90,
    },
    {
      id: 'evt-5k',
      communityId: 'com-tagum-run',
      hostId: 'demo-paolo',
      title: 'Plaza easy 5K',
      sport: 'running',
      city: 'tagum',
      description: 'Out and back from the plaza. Lights on. We regroup at every kilometer.',
      startsAt: addDays(now, 3, 18, 30),
      timezone: 'Asia/Manila',
      locationName: 'Tagum City Plaza',
      address: 'Tagum City Plaza, Tagum',
      lat: 7.4475,
      lng: 125.8078,
      capacity: 30,
      createdAt: addDays(now, -4, 9, 0),
      coverUrl: 'sample:run',
      skillLevel: 'all',
      format: 'easy',
      pricePhp: null,
      durationMinutes: 45,
    },
    {
      id: 'evt-hike',
      communityId: 'com-apo',
      hostId: 'demo-kenji',
      title: 'Eden day hike',
      sport: 'hiking',
      city: 'davao',
      description: 'A short trail day. This sample does not book park entry. Bring your own arrangement if the gate asks for a fee.',
      startsAt: addDays(now, 6, 5, 0),
      timezone: 'Asia/Manila',
      locationName: 'Eden Nature Park trailhead',
      address: 'Toril, Davao City',
      lat: 7.0464,
      lng: 125.4412,
      capacity: 12,
      createdAt: addDays(now, -6, 9, 0),
      coverUrl: 'sample:hike',
      skillLevel: 'intermediate',
      format: 'day hike',
      pricePhp: 150,
      pricingType: 'entrance',
      durationMinutes: 300,
    },
    {
      id: 'evt-zumba',
      communityId: 'com-zumba',
      hostId: 'demo-liza',
      title: 'Riverside Zumba',
      sport: 'zumba',
      city: 'davao',
      description: 'One hour, all levels. We face the river so late arrivals can slip in at the back.',
      startsAt: addDays(now, 1, 17, 0),
      timezone: 'Asia/Manila',
      locationName: 'Riverside covered court',
      address: 'Riverside, Davao City',
      lat: 7.073,
      lng: 125.612,
      capacity: 16,
      createdAt: addDays(now, -3, 9, 0),
      coverUrl: 'sample:dance',
      skillLevel: 'beginner',
      format: 'social',
      pricePhp: null,
      durationMinutes: 60,
    },
    {
      id: 'evt-step',
      communityId: 'com-step',
      hostId: 'demo-liza',
      title: 'Step practice night',
      sport: 'step_dance',
      city: 'tagum',
      description: 'Walkthrough, then two full runs of the sequence. Street shoes are fine.',
      startsAt: addDays(now, 4, 19, 0),
      timezone: 'Asia/Manila',
      locationName: 'Tagum covered court',
      address: 'Tagum City',
      lat: 7.446,
      lng: 125.809,
      capacity: 14,
      createdAt: addDays(now, -2, 9, 0),
      coverUrl: 'sample:dance',
      skillLevel: 'all',
      format: '8-count',
      pricePhp: null,
      durationMinutes: 75,
    },
    {
      id: 'evt-tagum-hoops',
      communityId: 'com-tagum-hoops',
      hostId: 'demo-carlo',
      title: 'Open run, mixed levels',
      sport: 'basketball',
      city: 'tagum',
      description: 'Pickup games to eleven. Teams are drawn at the door so you do not need to bring a squad.',
      startsAt: addDays(now, 1, 19, 0),
      timezone: 'Asia/Manila',
      locationName: 'Tagum Open Gym',
      address: 'Sample address, Apokon Road, Tagum',
      lat: 7.449,
      lng: 125.812,
      capacity: 15,
      createdAt: addDays(now, -3, 9, 0),
      coverUrl: 'sample:ball',
      skillLevel: 'all',
      format: 'pickup',
      pricePhp: null,
      durationMinutes: 120,
    },
    {
      id: 'evt-tagum-pb',
      communityId: 'com-tagum-pb',
      hostId: 'demo-migs',
      title: 'Beginner pickleball social',
      sport: 'pickleball',
      city: 'tagum',
      description: 'First hour is a walkthrough of serving and scoring. Then short games with a new partner each round. Paddles provided.',
      startsAt: addDays(now, 2, 18, 0),
      timezone: 'Asia/Manila',
      locationName: 'Tagum Pickle Yard',
      address: 'Sample address, Magugpo East, Tagum',
      lat: 7.451,
      lng: 125.806,
      capacity: 12,
      createdAt: addDays(now, -3, 10, 0),
      coverUrl: 'sample:court',
      skillLevel: 'beginner',
      format: 'doubles',
      pricePhp: 100,
      pricingType: 'per_person',
      durationMinutes: 120,
    },
    {
      id: 'evt-tagum-hike',
      communityId: 'com-tagum-hike',
      hostId: 'demo-joy',
      title: 'Morning ridge hike',
      sport: 'hiking',
      city: 'tagum',
      description: 'About three hours on the trail with a shared ride from Tagum. Sample plan. The entrance fee is collected at the gate, not by MOVA.',
      startsAt: addDays(now, 5, 5, 0),
      timezone: 'Asia/Manila',
      locationName: 'Tagum Overland Terminal, main gate',
      address: 'Tagum City',
      lat: 7.447,
      lng: 125.804,
      capacity: 10,
      createdAt: addDays(now, -2, 10, 0),
      coverUrl: 'sample:hike',
      skillLevel: 'beginner',
      format: 'day hike',
      pricePhp: 100,
      pricingType: 'entrance',
      durationMinutes: 240,
    },
  ];

  const goingIds = ['demo-maya', 'demo-liza', 'demo-nilo', 'demo-bea', 'demo-omar', 'demo-faith', 'demo-jen', 'demo-carlo'];
  const rsvps: RsvpRow[] = goingIds.map((userId, index) => ({
    eventId: 'evt-dink',
    userId,
    status: 'going' as const,
    waitlistPosition: null,
    token: `mova1.evt-dink.${userId}.seed${index + 1}`,
    updatedAt: addDays(now, -2, 10, index),
  }));
  rsvps.push(
    {
      eventId: 'evt-dink',
      userId: 'demo-paolo',
      status: 'waitlist',
      waitlistPosition: 1,
      token: null,
      updatedAt: addDays(now, -1, 15, 0),
    },
    {
      eventId: 'evt-dink',
      userId: 'demo-kenji',
      status: 'waitlist',
      waitlistPosition: 2,
      token: null,
      updatedAt: addDays(now, -1, 16, 0),
    },
    {
      eventId: 'evt-5k',
      userId: 'demo-paolo',
      status: 'going',
      waitlistPosition: null,
      token: 'mova1.evt-5k.demo-paolo.seed',
      updatedAt: addDays(now, -1, 9, 0),
    },
    {
      eventId: 'evt-5k',
      userId: 'demo-bea',
      status: 'going',
      waitlistPosition: null,
      token: 'mova1.evt-5k.demo-bea.seed',
      updatedAt: addDays(now, -1, 9, 10),
    },
    {
      eventId: 'evt-hike',
      userId: 'demo-kenji',
      status: 'going',
      waitlistPosition: null,
      token: 'mova1.evt-hike.demo-kenji.seed',
      updatedAt: addDays(now, -2, 9, 0),
    },
    {
      eventId: 'evt-hike',
      userId: 'demo-faith',
      status: 'going',
      waitlistPosition: null,
      token: 'mova1.evt-hike.demo-faith.seed',
      updatedAt: addDays(now, -2, 9, 20),
    },
    {
      eventId: 'evt-zumba',
      userId: 'demo-liza',
      status: 'going',
      waitlistPosition: null,
      token: 'mova1.evt-zumba.demo-liza.seed',
      updatedAt: addDays(now, -1, 8, 0),
    },
    {
      eventId: 'evt-zumba',
      userId: 'demo-jen',
      status: 'going',
      waitlistPosition: null,
      token: 'mova1.evt-zumba.demo-jen.seed',
      updatedAt: addDays(now, -1, 8, 15),
    },
  );

  const attendance: DemoAttendance[] = [];
  const pastPlan: { sport: Sport; city: City; idPrefix: string; host: string; people: string[] }[] = [
    { sport: 'pickleball', city: 'davao', idPrefix: 'past-pb', host: 'demo-maya', people: ['demo-maya', 'demo-liza', 'demo-nilo', 'demo-paolo', 'demo-bea', 'demo-omar'] },
    { sport: 'running', city: 'davao', idPrefix: 'past-run-dv', host: 'demo-maya', people: ['demo-maya', 'demo-rico', 'demo-omar'] },
    { sport: 'running', city: 'tagum', idPrefix: 'past-run-tg', host: 'demo-paolo', people: ['demo-amina', 'demo-paolo', 'demo-bea'] },
    { sport: 'basketball', city: 'tagum', idPrefix: 'past-bb', host: 'demo-paolo', people: ['demo-paolo', 'demo-carlo'] },
    { sport: 'hiking', city: 'davao', idPrefix: 'past-hk', host: 'demo-kenji', people: ['demo-kenji', 'demo-faith'] },
    { sport: 'zumba', city: 'davao', idPrefix: 'past-zm', host: 'demo-liza', people: ['demo-liza', 'demo-jen'] },
    { sport: 'step_dance', city: 'tagum', idPrefix: 'past-st', host: 'demo-liza', people: ['demo-liza', 'demo-bea'] },
  ];
  const counts: Record<string, number> = {
    'demo-maya:pickleball:davao': 6,
    'demo-liza:pickleball:davao': 4,
    'demo-nilo:pickleball:davao': 5,
    'demo-paolo:pickleball:davao': 2,
    'demo-bea:pickleball:davao': 3,
    'demo-omar:pickleball:davao': 4,
    'demo-maya:running:davao': 3,
    'demo-rico:running:davao': 1,
    'demo-omar:running:davao': 2,
    'demo-amina:running:tagum': 8,
    'demo-paolo:running:tagum': 4,
    'demo-bea:running:tagum': 2,
    'demo-paolo:basketball:tagum': 7,
    'demo-carlo:basketball:tagum': 5,
    'demo-kenji:hiking:davao': 5,
    'demo-faith:hiking:davao': 2,
    'demo-liza:zumba:davao': 5,
    'demo-jen:zumba:davao': 4,
    'demo-liza:step_dance:tagum': 3,
    'demo-bea:step_dance:tagum': 2,
  };

  for (const plan of pastPlan) {
    const max = Math.max(
      ...plan.people.map((id) => counts[`${id}:${plan.sport}:${plan.city}`] ?? 0),
    );
    for (let index = 0; index < max; index += 1) {
      const id = `${plan.idPrefix}-${index + 1}`;
      events.push({
        id,
        communityId: null,
        hostId: plan.host,
        title: `Past ${plan.sport} session ${index + 1}`,
        sport: plan.sport,
        city: plan.city,
        description: 'Demo history used only to count attendance. Not a verified result.',
        startsAt: addDays(now, -7 * (index + 1), 6, 30),
        timezone: 'Asia/Manila',
        locationName: plan.city === 'davao' ? 'Davao sample court' : 'Tagum sample court',
        address: plan.city === 'davao' ? 'Davao City' : 'Tagum City',
        lat: null,
        lng: null,
        capacity: 20,
        createdAt: addDays(now, -7 * (index + 1) - 1, 8, 0),
      });
      for (const userId of plan.people) {
        const wanted = counts[`${userId}:${plan.sport}:${plan.city}`] ?? 0;
        if (index < wanted) {
          attendance.push({
            eventId: id,
            userId,
            checkedInAt: addDays(now, -7 * (index + 1), 8, 0),
            checkedInBy: plan.host,
          });
        }
      }
    }
  }

  const reports: Report[] = [
    {
      id: 'rpt-spam',
      reporterId: 'demo-nilo',
      targetType: 'post',
      targetId: 'post-spam',
      reason: 'spam',
      details: 'Demo report against the sample spam post.',
      status: 'open',
      createdAt: addDays(now, -1, 11, 30),
      reporterName: 'Nilo Ramos',
    },
  ];

  return {
    version: 7,
    nonce: 100,
    sessionUserId: null,
    accounts,
    profiles,
    follows: [
      { followerId: 'demo-maya', followeeId: 'demo-paolo' },
      { followerId: 'demo-maya', followeeId: 'demo-liza' },
      { followerId: 'demo-maya', followeeId: 'demo-kenji' },
      { followerId: 'demo-paolo', followeeId: 'demo-maya' },
      { followerId: 'demo-liza', followeeId: 'demo-maya' },
      { followerId: 'demo-nilo', followeeId: 'demo-maya' },
    ],
    blocks: [],
    communities,
    members,
    posts,
    comments,
    reactions,
    events,
    rsvps,
    attendance,
    notifications: [
      {
        id: 'ntf-1',
        userId: 'demo-maya',
        type: 'community',
        title: 'Nilo joined Sunrise Pickleball',
        body: 'Demo notice. Nilo Ramos is in Davao Sunrise Pickleball.',
        readAt: null,
        createdAt: addDays(now, -1, 14, 0),
        idempotencyKey: 'seed:join:demo-nilo',
      },
      {
        id: 'ntf-2',
        userId: 'demo-paolo',
        type: 'waitlist',
        title: 'You are on the waitlist',
        body: 'Sunrise dink social is full. You are 1st on the waitlist.',
        readAt: null,
        createdAt: addDays(now, -1, 15, 0),
        idempotencyKey: 'seed:waitlist:evt-dink:demo-paolo',
      },
    ],
    saves: [{ userId: 'demo-maya', eventId: 'evt-hike' }],
    gallery: [
      {
        id: 'gal-1',
        ownerId: 'demo-maya',
        eventId: 'past-pb-1',
        url: 'sample:court',
        caption: 'Sample photo from a Saturday dink.',
        category: 'Courts',
        createdAt: addDays(now, -8, 9, 0),
      },
      {
        id: 'gal-2',
        ownerId: 'demo-kenji',
        eventId: 'past-hk-1',
        url: 'sample:hike',
        caption: 'Sample trail photo. Not a route recording.',
        category: 'Trails',
        createdAt: addDays(now, -10, 12, 0),
      },
      {
        id: 'gal-3',
        ownerId: 'demo-liza',
        eventId: 'past-zm-1',
        url: 'sample:dance',
        caption: 'Sample session photo.',
        category: 'Dance',
        createdAt: addDays(now, -6, 18, 0),
      },
      {
        id: 'gal-4',
        ownerId: 'demo-paolo',
        eventId: 'past-run-tg-1',
        url: 'sample:run',
        caption: 'Sample night-run photo.',
        category: 'Runs',
        createdAt: addDays(now, -5, 19, 0),
      },
    ],
    notes: [
      {
        id: 'note-1',
        senderId: 'demo-paolo',
        recipientId: 'demo-maya',
        body: 'If a court opens, I can drive down from Tagum. No rush if the list does not move.',
        readAt: null,
        createdAt: addDays(now, -1, 15, 20),
      },
    ],
    reports,
    ...emptyMoney(),
    venueBookings: seedBookings(now),
    postJoins: [
      { postId: 'post-invite-run', userId: 'demo-bea' },
      { postId: 'post-invite-run', userId: 'demo-paolo' },
      { postId: 'post-hike-joiners', userId: 'demo-amina' },
    ],
    ...seedChats(now),
    ...seedPartners(now),
  };
}

/**
 * Sample chats. The two direct chats stand in for players who matched as sports partners;
 * the app itself has no way to start a direct chat until matching ships.
 * Paolo (paolo_reyes) has unread messages in his direct chat, the Plaza 5K chat and Tagum Night Runs.
 */
export function seedChats(now: Date): Pick<DemoDb, 'chatThreads' | 'chatMessages' | 'chatReads'> {
  const ago = (minutes: number) => new Date(now.getTime() - minutes * 60_000).toISOString();
  const hour = 60;
  const day = 24 * hour;
  const chatThreads: DemoChatThread[] = [
    { id: 'chat-direct-maya-paolo', kind: 'direct', eventId: null, communityId: null, participantIds: ['demo-maya', 'demo-paolo'], createdAt: ago(2 * day) },
    { id: 'chat-direct-amina-bea', kind: 'direct', eventId: null, communityId: null, participantIds: ['demo-amina', 'demo-bea'], createdAt: ago(3 * day) },
    { id: 'chat-evt-5k', kind: 'event', eventId: 'evt-5k', communityId: null, participantIds: [], createdAt: ago(day + 4 * hour) },
    { id: 'chat-com-tagum-run', kind: 'group', eventId: null, communityId: 'com-tagum-run', participantIds: [], createdAt: ago(5 * day) },
    { id: 'chat-com-davao-pb', kind: 'group', eventId: null, communityId: 'com-davao-pb', participantIds: [], createdAt: ago(4 * day) },
  ];
  const lines: [string, string, string, number][] = [
    ['chat-direct-maya-paolo', 'demo-paolo', 'Hi Maya! We matched for pickleball. Up for doubles this week?', 2 * day - 30],
    ['chat-direct-maya-paolo', 'demo-maya', 'Yes! I can do Thursday early, before work.', 2 * day - 50],
    ['chat-direct-maya-paolo', 'demo-maya', 'Sunrise courts at 6 AM? Bring a spare paddle if you have one.', 2 * day - 52],
    ['chat-direct-maya-paolo', 'demo-paolo', 'Deal. I will drive down from Tagum the night before.', day + 3 * hour],
    ['chat-direct-maya-paolo', 'demo-maya', 'Nice. I booked court 2 for an hour.', 50],
    ['chat-direct-maya-paolo', 'demo-maya', 'Liza might join us for a four. Okay with you?', 48],
    ['chat-direct-amina-bea', 'demo-amina', 'Hey Bea, matched with you for easy runs. Do you run Sundays?', 3 * day - 20],
    ['chat-direct-amina-bea', 'demo-bea', 'Sundays at 5:30 AM, around the plaza. Join me!', 3 * day - 45],
    ['chat-direct-amina-bea', 'demo-amina', 'See you there. I will wear the orange cap.', 2 * day],
    ['chat-evt-5k', 'demo-paolo', 'Welcome to the Plaza 5K chat. We meet at the fountain, 6:15 PM.', day + 3 * hour],
    ['chat-evt-5k', 'demo-bea', 'Is there a bag drop?', day + 2 * hour],
    ['chat-evt-5k', 'demo-paolo', 'No bag drop, but my car is on the city hall side. You can leave things there.', day + 2 * hour - 6],
    ['chat-evt-5k', 'demo-paolo', 'Bring a light. Some stretches are dark.', day + 2 * hour - 8],
    ['chat-evt-5k', 'demo-bea', 'Bringing a friend who might RSVP later. Pace is easy, right?', 35],
    ['chat-com-tagum-run', 'demo-amina', 'Anyone up for a recovery jog tomorrow morning?', 7 * hour],
    ['chat-com-tagum-run', 'demo-joy', 'Me! 5:30 at the plaza?', 6 * hour + 40],
    ['chat-com-tagum-run', 'demo-amina', 'Perfect. Slow and chatty.', 6 * hour + 35],
    ['chat-com-tagum-run', 'demo-bea', 'Count me in. New shoes need breaking in.', 20],
    ['chat-com-davao-pb', 'demo-liza', 'Courts 1 and 2 are resurfaced. They play fast now.', day + 5 * hour],
    ['chat-com-davao-pb', 'demo-nilo', 'Finally! See everyone Saturday.', day + 4 * hour],
    ['chat-com-davao-pb', 'demo-maya', 'Beginners welcome at the 6:30 slot. Paddles to borrow by the bench.', 3 * hour],
  ];
  const chatMessages: DemoChatMessage[] = lines.map(([threadId, senderId, body, minutesAgo], index) => ({
    id: `msg-seed-${index + 1}`,
    threadId,
    senderId,
    body,
    hidden: false,
    createdAt: ago(minutesAgo),
  }));
  const chatReads: DemoChatRead[] = [
    { threadId: 'chat-direct-maya-paolo', userId: 'demo-paolo', lastReadAt: ago(day + 3 * hour) },
    { threadId: 'chat-direct-maya-paolo', userId: 'demo-maya', lastReadAt: ago(48) },
    { threadId: 'chat-direct-amina-bea', userId: 'demo-amina', lastReadAt: ago(2 * day) },
    { threadId: 'chat-direct-amina-bea', userId: 'demo-bea', lastReadAt: ago(3 * day - 45) },
    { threadId: 'chat-evt-5k', userId: 'demo-paolo', lastReadAt: ago(day + 2 * hour - 8) },
    { threadId: 'chat-evt-5k', userId: 'demo-bea', lastReadAt: ago(35) },
    { threadId: 'chat-com-tagum-run', userId: 'demo-paolo', lastReadAt: ago(7 * hour + 5) },
    { threadId: 'chat-com-davao-pb', userId: 'demo-maya', lastReadAt: ago(3 * hour) },
  ];
  return { chatThreads, chatMessages, chatReads };
}

/**
 * Sample partner matching. Signing in as paolo_reyes (Tagum, Magugpo Poblacion) shows five nearby players
 * at different distances, an incoming invite from Migs and a sent invite to Joy. "Fits my level" leaves Carlo and Joy.
 * Maya and Paolo already matched (their direct chat is in seedChats), and so did Amina and Bea.
 * Amina keeps a private profile and Kenji is not looking, so neither shows up for anyone.
 */
export function seedPartners(now: Date): Pick<DemoDb, 'partnerSettings' | 'partnerInvites' | 'partnerAreaLog'> {
  const ago = (minutes: number) => new Date(now.getTime() - minutes * 60_000).toISOString();
  const day = 24 * 60;
  const row = (userId: string, city: City, area: string, sports: Sport[], note: string, looking = true): DemoPartnerSettings => ({
    userId,
    looking,
    city,
    area,
    sports,
    note,
    updatedAt: ago(3 * day),
  });
  const partnerSettings: DemoPartnerSettings[] = [
    row('demo-paolo', 'tagum', 'tagum-magugpo', ['basketball', 'running'], 'Weeknight hoops at the gym, easy runs on weekends.'),
    row('demo-bea', 'tagum', 'tagum-magugpo', ['step_dance', 'pickleball'], 'Looking for a dink partner who does not mind a beginner.'),
    row('demo-carlo', 'tagum', 'tagum-mankilam', ['basketball'], 'Half-court runs most weeknights. Need a fourth.'),
    row('demo-joy', 'tagum', 'tagum-apokon', ['running', 'hiking'], 'Slow 5 AM runs and weekend trails. Chatty pace.'),
    row('demo-migs', 'tagum', 'tagum-la-filipina', ['pickleball', 'basketball'], 'Learning hoops. Patient partners welcome. I bring spare paddles.'),
    row('demo-rosa', 'tagum', 'tagum-madaum', ['basketball', 'pickleball'], 'Still love a pickup game after closing the courts.'),
    row('demo-amina', 'tagum', 'tagum-canocotan', ['running'], 'Easy runs only.'),
    row('demo-maya', 'davao', 'davao-ecoland', ['pickleball', 'running'], 'Doubles partner for early games, any level that loves to rally.'),
    row('demo-nilo', 'davao', 'davao-matina', ['pickleball'], 'Still learning the kitchen line. Happy to drill.'),
    row('demo-omar', 'davao', 'davao-talomo', ['pickleball', 'running'], 'Left side player. Coffee after.'),
    row('demo-faith', 'davao', 'davao-toril', ['hiking', 'pickleball'], 'New to trails, happy to go slow.'),
    row('demo-liza', 'davao', 'davao-lanang', ['zumba', 'step_dance'], 'Dance buddy for riverside Zumba.'),
    row('demo-kenji', 'davao', 'davao-bajada', ['hiking'], 'Off for now.', false),
  ];
  const partnerInvites: InviteRow[] = [
    { fromId: 'demo-paolo', toId: 'demo-maya', status: 'accepted', createdAt: ago(2 * day + 60), respondedAt: ago(2 * day + 35) },
    { fromId: 'demo-amina', toId: 'demo-bea', status: 'accepted', createdAt: ago(3 * day + 60), respondedAt: ago(3 * day + 25) },
    { fromId: 'demo-migs', toId: 'demo-paolo', status: 'pending', createdAt: ago(5 * 60), respondedAt: null },
    { fromId: 'demo-paolo', toId: 'demo-joy', status: 'pending', createdAt: ago(day), respondedAt: null },
    { fromId: 'demo-omar', toId: 'demo-maya', status: 'pending', createdAt: ago(3 * 60), respondedAt: null },
  ];
  return { partnerSettings, partnerInvites, partnerAreaLog: [] };
}

function seedBookings(now: Date): DemoDb['venueBookings'] {
  const today = courtToday(now);
  const rows: { id: string; venueId: string; userId: string; offset: number; hour: number; hours: number }[] = [
    { id: 'book-seed-1', venueId: 'ven-yard', userId: 'demo-migs', offset: 1, hour: 18, hours: 2 },
    { id: 'book-seed-2', venueId: 'ven-yard', userId: 'demo-bea', offset: 2, hour: 7, hours: 1 },
    { id: 'book-seed-3', venueId: 'ven-gym', userId: 'demo-carlo', offset: 1, hour: 19, hours: 2 },
  ];
  return rows.map((row) => {
    const day = addDay(today, row.offset);
    return {
      id: row.id,
      venueId: row.venueId,
      userId: row.userId,
      hours: row.hours,
      startsAt: slotStart(day, row.hour),
      day,
      hour: row.hour,
      paymentId: `seed-${row.id}`,
      status: 'confirmed' as const,
    };
  });
}
