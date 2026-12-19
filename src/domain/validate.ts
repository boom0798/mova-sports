import { inviteProblem } from './feed';
import { normalizeFraming } from './framing';
import type { CreateEventInput, CreatePostInput } from './types';

export function validatePost(input: CreatePostInput, now = new Date()): string | null {
  const body = input.body.trim();
  if (body.length < 2) return 'Write a little more so people know what you mean.';
  if (body.length > 2000) return 'Posts stay under 2,000 characters.';
  if (input.mediaFraming && !normalizeFraming(input.mediaFraming)) return 'That photo framing could not be saved. Adjust the photo again.';
  if (input.kind === 'invite') return inviteProblem(input, now);
  return null;
}

export function validateEvent(input: CreateEventInput): string | null {
  if (input.title.trim().length < 3) return 'Give the session a name.';
  if (!Number.isInteger(input.capacity) || input.capacity < 1 || input.capacity > 500) {
    return 'Capacity is a whole number from 1 to 500.';
  }
  if (input.locationName.trim().length < 2) return 'Add a place name.';
  if (Number.isNaN(Date.parse(input.startsAt))) return 'The start time is not a valid date.';
  return null;
}

export function validateUsername(username: string): string | null {
  if (!/^[a-z0-9_]{3,20}$/.test(username)) {
    return 'Usernames are 3–20 characters: lowercase letters, numbers, and underscores.';
  }
  return null;
}
