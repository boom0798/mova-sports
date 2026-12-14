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
};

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
