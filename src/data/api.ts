import type { PushDecision } from '../domain/push';
import type {
  AppNotification,
  BoardRow,
  City,
  Comment,
  Community,
  CommunityRole,
  CreateCommunityInput,
  CreateEventInput,
  CreatePostInput,
  EventItem,
  FeedFilter,
  GalleryItem,
  Member,
  Note,
  Post,
  Profile,
  ReactionKind,
  ProfilePatch,
  Report,
  RsvpPerson,
  SignUpInput,
  Sport,
} from '../domain/types';

export class MovaError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'MovaError';
  }
}

export interface MovaApi {
  readonly mode: 'demo' | 'live';
  getSession(): Promise<Profile | null>;
  signIn(email: string, password: string): Promise<Profile>;
  signUp(input: SignUpInput): Promise<Profile>;
  signInDemo(userId: string): Promise<Profile>;
  signOut(): Promise<void>;
  deleteAccount(): Promise<void>;
  resetDemo(): Promise<void>;
  updateProfile(patch: ProfilePatch): Promise<Profile>;
  getProfile(id: string): Promise<Profile | null>;
  listPeople(): Promise<Profile[]>;
  listPosts(filter: FeedFilter): Promise<Post[]>;
  listPostsByAuthor(authorId: string): Promise<Post[]>;
  getPost(id: string): Promise<Post | null>;
  createPost(input: CreatePostInput): Promise<Post>;
  toggleJoinPost(postId: string): Promise<boolean>;
  listPostJoiners(postId: string): Promise<Post['author'][]>;
  react(postId: string, kind: ReactionKind): Promise<void>;
  listComments(postId: string): Promise<Comment[]>;
  comment(postId: string, body: string): Promise<void>;
  listCommunities(filter: { city: City | 'all'; sport: Sport | 'all' }): Promise<Community[]>;
  getCommunity(id: string): Promise<Community | null>;
  listMembers(communityId: string): Promise<Member[]>;
  createCommunity(input: CreateCommunityInput): Promise<Community>;
  joinCommunity(id: string): Promise<void>;
  leaveCommunity(id: string): Promise<void>;
  setMemberRole(communityId: string, userId: string, role: CommunityRole | 'remove'): Promise<void>;
  listEvents(filter: { city: City | 'all'; sport: Sport | 'all'; when: 'upcoming' | 'past' }): Promise<EventItem[]>;
  getEvent(id: string): Promise<EventItem | null>;
  listRsvps(eventId: string): Promise<RsvpPerson[]>;
  /** Creates one session, or one per week when input.repeatWeeks is above 1; returns the first. */
  createEvent(input: CreateEventInput): Promise<EventItem>;
  /** Every session of a weekly series, week 1 first. */
  listSeries(seriesId: string): Promise<EventItem[]>;
  /** Host only. Adds `weeks` more weekly sessions after the last one (a series stays at most 26 weeks); returns the new sessions. */
  extendSeries(seriesId: string, weeks: number): Promise<EventItem[]>;
  /** Host only. Gives a TBD session its real start time, clears the TBD flag and tells everyone who joined. */
  setEventDate(eventId: string, startsAt: string): Promise<EventItem>;
  rsvp(eventId: string): Promise<{ status: 'going' | 'waitlist' }>;
  cancelRsvp(eventId: string): Promise<void>;
  checkIn(eventId: string, token: string): Promise<{ already: boolean; name: string }>;
  markAttended(eventId: string, userId: string): Promise<{ already: boolean; name: string }>;
  board(sport: Sport, city: City): Promise<BoardRow[]>;
  listNotifications(): Promise<AppNotification[]>;
  markAllNotificationsRead(): Promise<void>;
  sendTestNotification(): Promise<PushDecision>;
  listNotes(): Promise<Note[]>;
  sendNote(toUserId: string, body: string): Promise<void>;
  follow(userId: string): Promise<void>;
  unfollow(userId: string): Promise<void>;
  isFollowing(userId: string): Promise<boolean>;
  followerCount(userId: string): Promise<{ followers: number; following: number }>;
  report(input: { targetType: Report['targetType']; targetId: string; reason: string; details: string }): Promise<void>;
  block(userId: string): Promise<void>;
  unblock(userId: string): Promise<void>;
  listBlocks(): Promise<Profile[]>;
  listReports(): Promise<Report[]>;
  resolveReport(id: string, action: 'hide' | 'dismiss'): Promise<void>;
  canModerate(): Promise<boolean>;
  toggleSave(eventId: string): Promise<boolean>;
  listGallery(): Promise<GalleryItem[]>;
  addGalleryItem(input: { eventId: string | null; url: string; caption: string; category: string }): Promise<GalleryItem>;
  removeGalleryItem(id: string): Promise<void>;
  setEventCover(eventId: string, url: string | null): Promise<void>;
  setCommunityBanner(communityId: string, url: string | null): Promise<void>;
  listVenues(): Promise<import('./moneyDemo').DemoVenue[]>;
  setVenueCover(venueId: string, url: string | null): Promise<void>;
  venueSlots(venueId: string, day: string): Promise<import('../domain/courts').CourtSlot[]>;
  listMyBookings(): Promise<import('../domain/courts').CourtBooking[]>;
  listOwnerBookings(): Promise<import('../domain/courts').CourtBooking[]>;
  saveVenue(input: import('../domain/courts').SaveCourtInput): Promise<import('./moneyDemo').DemoVenue>;
  setSlotClosed(venueId: string, day: string, hour: number, closed: boolean): Promise<void>;
  cancelBooking(bookingId: string): Promise<void>;
  listRaces(): Promise<(import('./moneyDemo').DemoRace & { tiers: import('./moneyDemo').DemoTier[] })[]>;
  listCart(): Promise<import('./moneyDemo').DemoCartLine[]>;
  addToCart(productId: string, size: string, color: string): Promise<void>;
  listProducts(): Promise<import('./moneyDemo').ShopProduct[]>;
  getShop(): Promise<import('./moneyDemo').ShopFront>;
  saveShop(patch: Partial<import('./moneyDemo').ShopFront>): Promise<import('./moneyDemo').ShopFront>;
  setCategoryImage(categoryId: string, url: string): Promise<void>;
  saveProduct(input: import('../domain/shop').SaveProductInput): Promise<import('./moneyDemo').ShopProduct>;
  deleteProduct(id: string): Promise<void>;
  plusStatus(): Promise<{ active: boolean; monthlyPhp: number; code: string | null }>;
  startCheckout(input: { kind: 'session' | 'venue' | 'ticket' | 'plus' | 'merch'; refId: string; quantity?: number; slot?: { day: string; hour: number } | null }): Promise<import('./moneyDemo').DemoPayment>;
  payDemo(paymentId: string, channel: 'gcash' | 'maya'): Promise<{ payment: import('./moneyDemo').DemoPayment; duplicate: boolean }>;
  listOrders(): Promise<import('./moneyDemo').DemoOrder[]>;
  advanceOrder(orderId: string): Promise<string>;
  quote(input: { kind: 'session' | 'venue' | 'ticket' | 'plus' | 'merch'; refId: string; quantity?: number }): Promise<{ label: string; subtotal: number; fee: number; total: number; simulated: true }>;
  setProductImage(slug: string, url: string, color?: string): Promise<void>;
  productImageOverride(slug: string): Promise<string | null>;
}
