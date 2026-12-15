import QRCode from 'qrcode';
import { StyleSheet, Text } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { colors, text } from './theme';

const styles = StyleSheet.create({
  fallback: { ...text(13), lineHeight: 18 },
});

/** A crisp QR drawn as one SVG path: dark squares on a light card, so door scanners read it in any light. */
export function PassQr({ value, size = 188 }: { value: string; size?: number }) {
  let count = 0;
  let path = '';
  try {
    const qr = QRCode.create(value, { errorCorrectionLevel: 'M' });
    count = qr.modules.size;
    const data = qr.modules.data;
    for (let row = 0; row < count; row += 1) {
      for (let col = 0; col < count; col += 1) {
        if (data[row * count + col]) path += `M${col} ${row}h1v1h-1z`;
      }
    }
  } catch {
    count = 0;
  }
  if (!count) {
    return (
      <Text selectable style={[styles.fallback, { color: colors.text }]} accessibilityLabel="Attendance code">
        {value}
      </Text>
    );
  }
  return (
    <Svg width={size} height={size} viewBox={`0 0 ${count} ${count}`} accessibilityLabel="Attendance QR code">
      <Path d={path} fill={colors.text} />
    </Svg>
  );
}
