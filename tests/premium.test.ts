import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { dateParts, seatStatus } from '../src/domain/ticket';
import { colors } from '../src/ui/palette';

function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}
const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
};

describe('dark theme', () => {
  it.each([
    ['text on cards', colors.text, colors.bgRaised],
    ['muted text on cards', colors.muted, colors.bgRaised],
    ['muted text on sunken panels', colors.muted, colors.bgSunken],
    ['lime on cards', colors.brand, colors.bgRaised],
    ['ink on the lime button', colors.primaryInk, colors.primary],
    ['soft lime text', colors.limeInk, colors.lime],
    ['text on feature panels', colors.onDarkMuted, colors.panel],
    ['errors on cards', colors.danger, colors.bgRaised],
  ])('%s is readable (4.5:1)', (_, fg, bg) => {
    expect(contrast(fg, bg)).toBeGreaterThanOrEqual(4.5);
  });

  it('field borders stand out from cards (3:1)', () => {
    expect(contrast(colors.field, colors.bgRaised)).toBeGreaterThanOrEqual(3);
  });

  it('uses the brand lime Jom chose', () => {
    expect(colors.brand).toBe('#BEE639');
  });

  it('the web page behind the app is dark too', () => {
    const html = readFileSync(join(import.meta.dirname, '..', 'public/index.html'), 'utf8');
    expect(html).toContain('background: #0a0b0a');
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
});
