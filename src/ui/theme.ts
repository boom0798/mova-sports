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
  web: { boxShadow: '0 6px 18px rgba(120, 160, 20, 0.28)' } as ViewStyle,
  default: { shadowColor: '#6E8F12', shadowOpacity: 0.28, shadowRadius: 12, shadowOffset: { width: 0, height: 5 }, elevation: 5 },
}) as ViewStyle;

/** A soft shadow that lifts a white card off the light page. */
export const lift: ViewStyle = Platform.select({
  web: { boxShadow: '0 4px 18px rgba(17, 19, 17, 0.07)' } as ViewStyle,
  default: { shadowColor: '#111311', shadowOpacity: 0.08, shadowRadius: 14, shadowOffset: { width: 0, height: 4 }, elevation: 3 },
}) as ViewStyle;
