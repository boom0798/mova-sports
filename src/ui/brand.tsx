import { Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { colors, sans } from './theme';

// The wave mark Jom chose (heavier line from mova-wave-bold.svg), drawn in code so it stays sharp on dark screens.
const WAVE = 'M12.03 89.61C9.7 91.95 8.76 95.34 9.55 98.54C10.35 101.75 12.76 104.3 15.91 105.28L34.63 111.1C48.74 115.49 64.11 111.69 74.56 101.24L153.51 22.3C161.59 14.22 172.54 9.68 183.97 9.68C195.39 9.68 206.35 14.22 214.43 22.3L291.96 99.82C300.04 107.91 311.02 112.45 322.45 112.44C333.89 112.43 344.86 107.87 352.93 99.77L419.91 32.56C422.24 30.22 423.18 26.83 422.38 23.63C421.59 20.42 419.18 17.87 416.03 16.89L397.31 11.07C383.2 6.68 367.82 10.48 357.38 20.93L278.43 99.88C261.61 116.7 234.33 116.7 217.51 99.88L139.98 22.35C131.89 14.26 120.92 9.72 109.48 9.73C98.05 9.74 87.08 14.3 79.01 22.4L12.03 89.61Z';

export function WaveMark({ width = 44, color = colors.brand }: { width?: number; color?: string }) {
  return (
    <Svg width={width} height={(width * 122.17) / 431.94} viewBox="0 0 431.94 122.17" accessibilityElementsHidden importantForAccessibility="no">
      <Path d={WAVE} fill="none" stroke={color} strokeWidth={18.55} strokeLinejoin="round" />
    </Svg>
  );
}

/** The horizontal lockup: lime wave, then MOVA in spaced capitals. */
/** The wave mark and wordmark. Pass the lime as color on dark surfaces such as the share poster. */
export function BrandLockup({ size = 'small', color = colors.brand }: { size?: 'small' | 'large'; color?: string }) {
  const large = size === 'large';
  return (
    <View accessible accessibilityRole="header" accessibilityLabel="MOVA" style={{ flexDirection: 'row', alignItems: 'center', gap: large ? 12 : 8 }}>
      <WaveMark width={large ? 76 : 46} color={color} />
      <Text style={{ fontFamily: sans, fontWeight: '600', fontSize: large ? 26 : 18, letterSpacing: large ? 6 : 4, color }}>MOVA</Text>
    </View>
  );
}
