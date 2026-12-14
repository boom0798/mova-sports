import { zonedWallTimeToUtc } from './time';

export type AccountType = 'player' | 'court_owner';

export const COURT_ZONE = 'Asia/Manila';

export interface CourtHours {
  openHour: number;
  closeHour: number;
  closedSlots: string[];
}

export interface BookedSlot {
  day: string;
  hour: number;
  hours: number;
  status: 'confirmed' | 'cancelled';
}

export type SlotState = 'open' | 'booked' | 'closed' | 'past';

export interface CourtSlot {
  hour: number;
  label: string;
  state: SlotState;
}

export interface CourtBooking {
  id: string;
  venueId: string;
  venueName: string;
  userId: string;
  userName: string;
  day: string;
  hour: number;
  hours: number;
  status: 'confirmed' | 'cancelled';
  totalPhp: number;
}

export interface SaveCourtInput {
  id?: string;
  name: string;
  city: 'davao' | 'tagum';
  sports: string[];
  address: string;
  blurb: string;
  pricePerHour: number;
  pricingType: 'free' | 'per_hour' | 'per_person' | 'entrance';
  openHour: number;
  closeHour: number;
}

export function slotKey(day: string, hour: number): string {
  return `${day}@${String(hour).padStart(2, '0')}`;
}

export function hourLabel(hour: number): string {
  const wrapped = ((hour % 24) + 24) % 24;
  const suffix = wrapped < 12 ? 'AM' : 'PM';
  const twelve = wrapped % 12 === 0 ? 12 : wrapped % 12;
  return `${twelve}:00 ${suffix}`;
}

export function hoursLabel(openHour: number, closeHour: number): string {
  return `${hourLabel(openHour)} – ${hourLabel(closeHour)}`;
}

function wallParts(now: Date): { day: string; hour: number } {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: COURT_ZONE,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
  }).formatToParts(now);
  const bag: Record<string, string> = {};
  for (const part of parts) bag[part.type] = part.value;
  return { day: `${bag.year}-${bag.month}-${bag.day}`, hour: Number(bag.hour === '24' ? '0' : bag.hour) };
}

export function courtToday(now: Date): string {
  return wallParts(now).day;
}

export function isDay(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number) as [number, number, number];
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

export function addDay(day: string, count: number): string {
  const [year, month, date] = day.split('-').map(Number) as [number, number, number];
  return new Date(Date.UTC(year, month - 1, date + count)).toISOString().slice(0, 10);
}

export function dayLabel(day: string, today: string): string {
  const [year, month, date] = day.split('-').map(Number) as [number, number, number];
  const text = new Intl.DateTimeFormat('en-PH', { timeZone: 'UTC', weekday: 'short', month: 'short', day: 'numeric' }).format(
    new Date(Date.UTC(year, month - 1, date)),
  );
  if (day === today) return `Today · ${text}`;
  if (day === addDay(today, 1)) return `Tomorrow · ${text}`;
  return text;
}

export function nextDays(now: Date, count: number): { value: string; label: string }[] {
  const today = courtToday(now);
  return Array.from({ length: count }, (_, index) => {
    const value = addDay(today, index);
    return { value, label: dayLabel(value, today) };
  });
}

export function slotStart(day: string, hour: number): string {
  const [year, month, date] = day.split('-').map(Number) as [number, number, number];
  return zonedWallTimeToUtc({ year, month, day: date, hour, minute: 0 }, COURT_ZONE).toISOString();
}

function bookedHours(bookings: BookedSlot[], day: string): Set<number> {
  const taken = new Set<number>();
  for (const booking of bookings) {
    if (booking.status !== 'confirmed' || booking.day !== day) continue;
    for (let step = 0; step < booking.hours; step += 1) taken.add(booking.hour + step);
  }
  return taken;
}

/** Every bookable hour of one day, with the reason a slot cannot be taken. */
export function daySlots(court: CourtHours, bookings: BookedSlot[], day: string, now: Date): CourtSlot[] {
  const current = wallParts(now);
  const taken = bookedHours(bookings, day);
  const closed = new Set(court.closedSlots);
  const slots: CourtSlot[] = [];
  for (let hour = court.openHour; hour < court.closeHour; hour += 1) {
    let state: SlotState = 'open';
    if (day < current.day || (day === current.day && hour <= current.hour)) state = 'past';
    else if (taken.has(hour)) state = 'booked';
    else if (closed.has(slotKey(day, hour))) state = 'closed';
    slots.push({ hour, label: hourLabel(hour), state });
  }
  return slots;
}

/** Returns why a booking cannot be made, or null when every hour in it is open. */
export function bookingProblem(
  court: CourtHours,
  bookings: BookedSlot[],
  request: { day: string; hour: number; hours: number },
  now: Date,
): string | null {
  if (!isDay(request.day)) return 'Pick a day for the booking.';
  if (!Number.isInteger(request.hour) || !Number.isInteger(request.hours) || request.hours < 1) {
    return 'Pick a start time and how many hours.';
  }
  if (request.hour < court.openHour || request.hour + request.hours > court.closeHour) {
    return `This court is open ${hoursLabel(court.openHour, court.closeHour)}.`;
  }
  const slots = daySlots(court, bookings, request.day, now);
  for (let step = 0; step < request.hours; step += 1) {
    const slot = slots.find((item) => item.hour === request.hour + step);
    if (!slot) return 'That time is outside the court hours.';
    if (slot.state === 'past') return 'That time has already passed.';
    if (slot.state === 'booked') return `${slot.label} is already booked. Pick another time.`;
    if (slot.state === 'closed') return `The owner closed ${slot.label}. Pick another time.`;
  }
  return null;
}

export function courtProblem(input: SaveCourtInput): string | null {
  if (input.name.trim().length < 3) return 'Give the court a name.';
  if (input.sports.length === 0) return 'Pick at least one sport played here.';
  if (!Number.isInteger(input.openHour) || !Number.isInteger(input.closeHour)) return 'Pick opening and closing hours.';
  if (input.openHour < 0 || input.closeHour > 24 || input.closeHour <= input.openHour) {
    return 'Closing time has to be after opening time.';
  }
  if (!Number.isFinite(input.pricePerHour) || input.pricePerHour < 0) return 'The price cannot be negative.';
  if (input.pricingType !== 'free' && input.pricePerHour <= 0) return 'Add a price, or set the court to free.';
  return null;
}
