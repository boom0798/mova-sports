import QRCode from 'qrcode';
import { StyleSheet, Text, View } from 'react-native';
import { colors, text } from './theme';

export function AttendanceQr({ value }: { value: string }) {
  let size = 0;
  let modules: Uint8Array | null = null;
  try {
    const qr = QRCode.create(value, { errorCorrectionLevel: 'M' });
    size = qr.modules.size;
    modules = qr.modules.data;
  } catch {
    modules = null;
  }
  if (!modules || size === 0) {
    return (
      <Text selectable style={styles.fallback} accessibilityLabel="Attendance code">
        {value}
      </Text>
    );
  }
  const cell = 196 / size;
  return (
    <View accessibilityLabel="Attendance QR code" style={styles.wrap}>
      <View style={{ width: 196, height: 196, flexDirection: 'row', flexWrap: 'wrap', backgroundColor: '#F5F7F2' }}>
        {Array.from(modules).map((on, index) => (
          <View key={index} style={{ width: cell, height: cell, backgroundColor: on ? '#141414' : '#F5F7F2' }} />
        ))}
      </View>
      <Text selectable style={styles.code}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { backgroundColor: '#F5F7F2', borderRadius: 16, padding: 12, alignItems: 'center', gap: 10 },
  code: { ...text(11, '500', colors.bg), textAlign: 'center' },
  fallback: { ...text(13), lineHeight: 18 },
});
