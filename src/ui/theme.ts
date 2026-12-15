import { Platform, type TextStyle, type ViewStyle } from 'react-native';

import { colors } from './palette';

export { colors };

// The smallest text size used anywhere in the app. Smaller is hard to read on a phone in daylight.
export const MIN_TEXT = 12;

export const sans = Platform.select({
  web: 'Outfit, "Avenir Next", "Trebuchet MS", sans-serif',
  default: undefined,
});

// Bold condensed italic for headlines, in the spirit of race bibs and stadium boards.
export const display = Platform.select({
  web: '"Barlow Condensed", "Arial Narrow", Impact, sans-serif',
  ios: 'AvenirNextCondensed-HeavyItalic',
  default: 'sans-serif-condensed',
});

export const shopDisplay = Platform.select({
  web: '"Barlow Condensed", Impact, sans-serif',
  default: undefined,
});

export const frame: ViewStyle = {
  width: '100%',
  maxWidth: 520,
  alignSelf: 'center',
  flex: 1,
};

export function text(size: number, weight: TextStyle['fontWeight'] = '400', color = colors.text): TextStyle {
  return {
    color,
    fontSize: size,
    fontWeight: weight,
    fontFamily: sans,
  };
}

/** A headline in MOVA's display type: condensed, heavy, italic and upper case. */
export function heading(size: number, color = colors.text): TextStyle {
  return {
    color,
    fontSize: size,
    lineHeight: Math.round(size * 1.02),
    fontWeight: '800',
    fontStyle: 'italic',
    fontFamily: display,
    textTransform: 'uppercase',
    letterSpacing: 0.2,
  };
}

/** A small upper-case label, like the kicker above a title. */
export function kicker(color = colors.muted): TextStyle {
  return { ...text(12, '700', color), letterSpacing: 1.2, textTransform: 'uppercase' };
}

export const radius = { card: 20, chip: 999, field: 14 };

/** A soft lime glow under the main accent elements. */
export const glow: ViewStyle = Platform.select({
  web: { boxShadow: '0 8px 28px rgba(190, 230, 57, 0.28)' } as ViewStyle,
  default: { shadowColor: '#BEE639', shadowOpacity: 0.35, shadowRadius: 14, shadowOffset: { width: 0, height: 6 }, elevation: 6 },
}) as ViewStyle;

/** A deep shadow that lifts a card off the black background. */
export const lift: ViewStyle = Platform.select({
  web: { boxShadow: '0 12px 32px rgba(0, 0, 0, 0.45)' } as ViewStyle,
  default: { shadowColor: '#000', shadowOpacity: 0.45, shadowRadius: 16, shadowOffset: { width: 0, height: 10 }, elevation: 8 },
}) as ViewStyle;
