import type { PushDecision } from '../domain/push';
import type {
  AppNotification,
  ChatMessage,
  ChatSummary,
  ChatThread,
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
  PartnerCard,
  PartnerFilter,
  PartnerInvite,
  PartnerSettings,
  PartnerSettingsInput,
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
  createEvent(input: CreateEventInput): Promise<EventItem>;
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
  /** Chats I can see, newest activity first. Includes session and group chats nobody has opened yet (id null). */
  listChats(): Promise<ChatSummary[]>;
  /** One chat, or null if it is gone or not mine. A direct chat where one person blocked the other comes back with blocked true. */
  getChat(threadId: string): Promise<ChatThread | null>;
  /** Messages oldest first, without hidden ones and without anyone blocked either way. */
  listChatMessages(threadId: string): Promise<ChatMessage[]>;
  sendChatMessage(threadId: string, body: string): Promise<ChatMessage>;
  markChatRead(threadId: string): Promise<void>;
  /** The session chat's id, created the first time. Only the host and players who are going. */
  openEventChat(eventId: string): Promise<string>;
  /** The group chat's id, created the first time. Members only. */
  openGroupChat(communityId: string): Promise<string>;
  /** My own partner settings. Defaults (not looking) when I never set them. */
  getPartnerSettings(): Promise<PartnerSettings>;
  /** Turn Looking on or off, pick an area, sports and a short note (up to 140 characters). Turning it off hides me at once. */
  savePartnerSettings(input: PartnerSettingsInput): Promise<PartnerSettings>;
  /** Players looking for partners near me, closest first. Rounded distance only: never an area or coordinates. Empty while I am not looking. */
  listPartners(filter: PartnerFilter): Promise<PartnerCard[]>;
  /** Partner invites waiting for my answer, newest first. */
  listPartnerInvites(): Promise<PartnerInvite[]>;
  invitePartner(userId: string): Promise<void>;
  /** Accept or decline their invite. On accept, returns the id of our direct chat. */
  respondPartnerInvite(userId: string, accept: boolean): Promise<string | null>;
  /** Take back an invite I sent that is still waiting. */
  cancelPartnerInvite(userId: string): Promise<void>;
  /** Our direct chat, or null when we have not matched or one of us blocked the other. */
  getDirectChatWith(userId: string): Promise<string | null>;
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
