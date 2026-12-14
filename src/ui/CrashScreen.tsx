import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';
import { crashDetail } from '../domain/crash';
import { Button } from './components';
import { colors, frame, text } from './theme';

export function CrashScreen({ error, onRetry, onHome }: { error: unknown; onRetry: () => void; onHome: () => void }) {
  const detail = crashDetail(error, typeof __DEV__ !== 'undefined' && __DEV__);
  return (
    <View style={styles.page}>
      <View style={styles.box} accessibilityRole="alert">
        <View style={styles.icon}>
          <Ionicons name="refresh" size={28} color={colors.text} accessibilityElementsHidden importantForAccessibility="no" />
        </View>
        <Text style={styles.title}>Something went wrong</Text>
        <Text style={styles.body}>This screen stopped working. Your posts, bookings and payments are safe. Try again, or go back to Home.</Text>
        {detail ? <Text style={styles.detail}>{detail}</Text> : null}
        <View style={styles.actions}>
          <Button label="Try again" onPress={onRetry} />
          <Button label="Go to home" tone="soft" onPress={onHome} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.bg, justifyContent: 'center', padding: 24 },
  box: { ...frame, flex: 0, gap: 12, alignItems: 'stretch' },
  icon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.lime,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
  },
  title: { ...text(22, '800'), textAlign: 'center' },
  body: { ...text(15, '400', colors.muted), textAlign: 'center', lineHeight: 22 },
  detail: { ...text(12, '500', colors.danger), textAlign: 'center' },
  actions: { gap: 10, marginTop: 8 },
});
