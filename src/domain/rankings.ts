import { ATTENDANCE_DISCLAIMER, PICKLEBALL_NOTE, boardTitle } from './sports';
import type { BoardRow, City, Sport } from './types';

export interface AttendanceMark {
  userId: string;
  sport: Sport;
  city: City;
  eventId: string;
  checkedIn: boolean;
}

export interface BoardPerson {
  userId: string;
  displayName: string;
  username: string;
  visibility: 'public' | 'members' | 'private';
  deleted: boolean;
  demo: boolean;
}

export interface AttendanceBoard {
  sport: Sport;
  city: City;
  title: string;
  disclaimer: string;
  pickleballNote: string | null;
  verifiedResults: null;
  rows: BoardRow[];
}

/**
 * One sport, one city, checked-in sessions only.
 * Private, members-only, and deleted profiles stay off the public board.
 * Rows have a session count. They never carry a rating.
 */
export function attendanceBoard(
  marks: AttendanceMark[],
  people: BoardPerson[],
  sport: Sport,
  city: City,
): AttendanceBoard {
  const peopleById = new Map(people.map((person) => [person.userId, person]));
  const sessions = new Map<string, { count: number; events: Set<string> }>();
  for (const mark of marks) {
    if (!mark.checkedIn || mark.sport !== sport || mark.city !== city) continue;
    const person = peopleById.get(mark.userId);
    if (!person || person.deleted || person.visibility !== 'public') continue;
    const bucket = sessions.get(mark.userId) ?? { count: 0, events: new Set<string>() };
    if (bucket.events.has(mark.eventId)) continue;
    bucket.events.add(mark.eventId);
    bucket.count += 1;
    sessions.set(mark.userId, bucket);
  }
  const rows: BoardRow[] = [...sessions.entries()]
    .map(([userId, bucket]) => {
      const person = peopleById.get(userId)!;
      return {
        userId,
        displayName: person.displayName,
        username: person.username,
        sport,
        city,
        sessions: bucket.count,
        kind: 'attendance' as const,
        demo: person.demo,
      };
    })
    .sort((a, b) => b.sessions - a.sessions || a.displayName.localeCompare(b.displayName));

  return {
    sport,
    city,
    title: boardTitle(sport),
    disclaimer: ATTENDANCE_DISCLAIMER,
    pickleballNote: sport === 'pickleball' ? PICKLEBALL_NOTE : null,
    verifiedResults: null,
    rows,
  };
}
