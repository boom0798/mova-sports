import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { dateParts, isLive, seatStatus } from '../src/domain/ticket';
import { colors } from '../src/ui/palette';

function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}
const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
};

describe('light theme', () => {
  it.each([
    ['text on cards', colors.text, colors.bgRaised],
    ['muted text on cards', colors.muted, colors.bgRaised],
    ['muted text on sunken panels', colors.muted, colors.bgSunken],
    ['accent green on cards', colors.brand, colors.bgRaised],
    ['accent green on the page', colors.brand, colors.bg],
    ['links on cards', colors.link, colors.bgRaised],
    ['text on the page', colors.text, colors.bg],
    ['muted text on the page', colors.muted, colors.bg],
    ['ink on the lime button', colors.primaryInk, colors.primary],
    ['soft lime text', colors.limeInk, colors.lime],
    ['text on feature panels', colors.onDarkMuted, colors.panel],
    ['errors on cards', colors.danger, colors.bgRaised],
    ['text on sheets', colors.text, colors.bgSheet],
    ['muted text on sheets', colors.muted, colors.bgSheet],
    ['gold on cards', colors.gold, colors.bgRaised],
    ['gold on its soft panel', colors.gold, colors.goldSoft],
    ['ink on gold', colors.goldInk, colors.gold],
    ['coral on cards', colors.coral, colors.bgRaised],
    ['coral on its soft panel', colors.coral, colors.coralSoft],
    ['ink on the orange banner', colors.orangeInk, colors.orange],
    ['orange text on cards', colors.orangeText, colors.bgRaised],
    ['orange text on the soft orange', colors.orangeText, colors.orangeSoft],
    ['text on the soft orange', colors.text, colors.orangeSoft],
    ['muted text on the soft orange', colors.muted, colors.orangeSoft],
    ['white on the dark button', colors.onDark, colors.panel],
  ])('%s is readable (4.5:1)', (_, fg, bg) => {
    expect(contrast(fg, bg)).toBeGreaterThanOrEqual(4.5);
  });

  it('uses Strava orange for banners, with dark text because white is too faint on it', () => {
    expect(colors.orange).toBe('#FC5200');
    expect(contrast(colors.onDark, colors.orange)).toBeLessThan(4.5);
    expect(contrast(colors.orangeInk, colors.orange)).toBeGreaterThanOrEqual(4.5);
  });

  it('keeps coral as the deeper shade of the same orange', () => {
    expect(colors.coral).toBe(colors.orangeText);
  });

  it('field borders stand out from cards (3:1)', () => {
    expect(contrast(colors.field, colors.bgRaised)).toBeGreaterThanOrEqual(3);
  });

  it('uses the brand lime Jom chose for filled accents', () => {
    expect(colors.primary).toBe('#BEE639');
  });

  it('never uses lime as text on white', () => {
    expect(contrast(colors.primary, colors.bgRaised)).toBeLessThan(4.5);
    expect(colors.brand).not.toBe(colors.primary);
    expect(colors.link).not.toBe(colors.primary);
  });

  it('puts white cards and sheets on a softer page', () => {
    expect(colors.bgRaised).toBe('#FFFFFF');
    expect(colors.bgSheet).toBe('#FFFFFF');
    expect(luminance(colors.bg)).toBeLessThan(luminance(colors.bgRaised));
    expect(luminance(colors.bgSunken)).toBeLessThan(luminance(colors.bg));
  });

  it('the web page behind the app is light too', () => {
    const html = readFileSync(join(import.meta.dirname, '..', 'public/index.html'), 'utf8');
    expect(html).toContain('background: #f4f5f1');
  });
});

describe('ticket card', () => {
  it('shows the date in the event time zone', () => {
    expect(dateParts('2026-12-19T22:30:00Z', 'Asia/Manila')).toMatchObject({ weekday: 'SUN', day: '20', month: 'DEC' });
  });

  it('describes how full a session is', () => {
    expect(seatStatus({ capacity: 10, goingCount: 4, myStatus: null })).toEqual({ filled: 0.4, label: '6 spots left', tone: 'open' });
    expect(seatStatus({ capacity: 10, goingCount: 9, myStatus: null }).label).toBe('Only 1 spot left');
    expect(seatStatus({ capacity: 10, goingCount: 10, myStatus: null }).tone).toBe('full');
    expect(seatStatus({ capacity: 10, goingCount: 10, myStatus: 'going' }).label).toBe("You're going");
    expect(seatStatus({ capacity: 0, goingCount: 0, myStatus: null }).filled).toBe(0);
  });

  it('knows when a session is being played', () => {
    const now = new Date('2026-12-15T10:00:00Z');
    expect(isLive({ startsAt: '2026-12-15T09:30:00Z', durationMinutes: 60 }, now)).toBe(true);
    expect(isLive({ startsAt: '2026-12-15T08:00:00Z', durationMinutes: 60 }, now)).toBe(false);
    expect(isLive({ startsAt: '2026-12-15T09:00:00Z', durationMinutes: null }, now)).toBe(true);
    expect(isLive({ startsAt: '2026-12-15T10:30:00Z', durationMinutes: 60 }, now)).toBe(false);
  });
});
