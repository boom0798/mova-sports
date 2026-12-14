import { Platform, type TextStyle, type ViewStyle } from 'react-native';

export const colors = {
  bg: '#FFFFFF',
  bgRaised: '#FFFFFF',
  bgSunken: '#F3FAE8',
  line: '#E1EBD3',
  text: '#111311',
  muted: '#5C6557',
  lime: '#DDF3BC',
  limeInk: '#111311',
  primary: '#111311',
  primaryInk: '#FFFFFF',
  brand: '#A8E60F',
  danger: '#B42318',
  warn: '#8A6A12',
  chip: '#111311',
  link: '#2F6B14',
  // Borders of things you type in or tap (fields, chips, outline buttons). 3:1 on white.
  field: '#879779',
  // Text and lines on the black panels (shop hero, owner and ask cards).
  onDark: '#FFFFFF',
  onDarkMuted: '#D9E2D0',
  // Hours that are past or closed, and photo placeholders.
  off: '#F4F5F2',
  offLine: '#ECEEE8',
  offText: '#8A9086',
  photoBg: '#E8E8E8',
  warnBg: '#F8E7B0',
};

// The smallest text size used anywhere in the app. Smaller is hard to read on a phone in daylight.
export const MIN_TEXT = 12;

export const sans = Platform.select({
  web: 'Outfit, "Avenir Next", "Trebuchet MS", sans-serif',
  default: undefined,
});

export const display = Platform.select({
  web: 'Fraunces, Georgia, serif',
  ios: 'Georgia',
  default: 'serif',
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
