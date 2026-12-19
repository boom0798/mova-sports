import type { CreateCommunityInput, SkillLevel, Sport } from './types';

/** What a group's usual meeting place is called, by sport. */
export function homeBaseLabel(sport: Sport): string {
  switch (sport) {
    case 'hiking':
      return 'Usual pick-up point';
    case 'running':
      return 'Usual start';
    case 'pickleball':
    case 'basketball':
      return 'Home court';
    default:
      return 'Home venue';
  }
}

export const GROUP_LEVELS: { value: SkillLevel; label: string }[] = [
  { value: 'all', label: 'All levels' },
  { value: 'beginner', label: 'Beginner friendly' },
  { value: 'intermediate', label: 'Intermediate' },
  { value: 'competitive', label: 'Competitive' },
];

export function levelLabel(level: SkillLevel): string {
  return GROUP_LEVELS.find((item) => item.value === level)?.label ?? 'All levels';
}

/** Name ideas the create screen offers for a sport and city. */
export function groupNameIdeas(sport: Sport, cityLabel: string): string[] {
  const city = cityLabel.replace(/ City$/, '');
  switch (sport) {
    case 'hiking':
      return [`${city} Weekend Hikers`, `${city} Trail Club`];
    case 'running':
      return [`${city} Run Club`, `${city} Morning Runners`];
    case 'pickleball':
      return [`${city} Pickleball Crew`, `${city} Dink Club`];
    case 'basketball':
      return [`${city} Pickup Hoops`, `${city} Run & Gun`];
    case 'zumba':
      return [`${city} Zumba Crew`];
    default:
      return [`${city} Step Dance Club`];
  }
}

export function groupProblem(input: CreateCommunityInput): string | null {
  const name = input.name.trim();
  if (name.length < 3) return 'Give the group a name.';
  if (name.length > 60) return 'Keep the name under 60 characters.';
  if (input.description.trim().length < 8) return 'Say what the group does together.';
  if (input.homeBase && input.homeBase.trim().length > 120) return 'Keep the meeting place under 120 characters.';
  if (input.schedule && input.schedule.trim().length > 80) return 'Keep the schedule under 80 characters.';
  return null;
}
