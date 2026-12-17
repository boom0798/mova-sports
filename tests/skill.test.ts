import { describe, expect, it } from 'vitest';
import { cleanSkills, fitLine, fitsMe, levelFit } from '../src/domain/skill';

describe('self-rated skill levels', () => {
  it('keeps only known sports and levels', () => {
    expect(cleanSkills({ pickleball: 'intermediate', chess: 'beginner', running: 'pro', hiking: 3 })).toEqual({ pickleball: 'intermediate' });
    expect(cleanSkills(null)).toEqual({});
    expect(cleanSkills(['beginner'])).toEqual({});
    expect(cleanSkills('competitive')).toEqual({});
  });

  it('compares a session level with yours', () => {
    expect(levelFit('all', 'beginner')).toBe('match');
    expect(levelFit('intermediate', 'intermediate')).toBe('match');
    expect(levelFit('intermediate', 'beginner')).toBe('step-up');
    expect(levelFit('competitive', 'beginner')).toBe('big-jump');
    expect(levelFit('beginner', 'competitive')).toBe('relaxed');
    expect(levelFit('competitive', undefined)).toBeNull();
  });

  it('counts a match or one step up as a fit', () => {
    expect(fitsMe('intermediate', 'beginner')).toBe(true);
    expect(fitsMe('competitive', 'beginner')).toBe(false);
    expect(fitsMe('beginner', 'competitive')).toBe(false);
    expect(fitsMe('all', undefined)).toBe(false);
  });

  it('explains the fit in plain words', () => {
    expect(fitLine('match', 'all', 'beginner')).toBe('Open to all levels, including beginner.');
    expect(fitLine('step-up', 'competitive', 'intermediate')).toBe('A step up from your intermediate level. Good for pushing yourself.');
    expect(fitLine('big-jump', 'competitive', 'beginner')).toBe('Well above your beginner level. Check with the host before you join.');
  });
});
