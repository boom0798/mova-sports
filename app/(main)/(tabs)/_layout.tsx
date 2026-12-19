import { Ionicons } from '@expo/vector-icons';
import { router, Tabs } from 'expo-router';
import { Platform, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PAID_FEATURES } from '../../../src/domain/features';
import { useAuthGate } from '../../../src/state/AuthGate';
import { PressScale } from '../../../src/ui/motion';
import { colors, glow, text } from '../../../src/ui/theme';

type IconName = keyof typeof Ionicons.glyphMap;

type Tab = { name: string; label: string; icon: IconName; iconOn: IconName };

// While paid features are hidden, Courts and Shop give way to Sessions and Rankings.
const LEFT: Tab[] = [
  { name: 'index', label: 'Home', icon: 'home-outline', iconOn: 'home' },
  PAID_FEATURES
    ? { name: 'courts', label: 'Courts', icon: 'calendar-outline', iconOn: 'calendar' }
    : { name: 'events', label: 'Sessions', icon: 'calendar-outline', iconOn: 'calendar' },
];
const RIGHT: Tab[] = [
  PAID_FEATURES
    ? { name: 'shop', label: 'Shop', icon: 'bag-handle-outline', iconOn: 'bag-handle' }
    : { name: 'rankings', label: 'Rankings', icon: 'trophy-outline', iconOn: 'trophy' },
  { name: 'profile', label: 'You', icon: 'person-circle-outline', iconOn: 'person-circle' },
];

export default function TabsLayout() {
  return (
    <Tabs
      tabBar={(props) => <PillBar {...props} />}
      screenOptions={{ headerShown: false, tabBarStyle: { display: 'none' } }}
    >
      <Tabs.Screen name="index" options={{ title: 'Home' }} />
      <Tabs.Screen name="courts" options={PAID_FEATURES ? { title: 'Courts' } : { href: null }} />
      <Tabs.Screen name="shop" options={PAID_FEATURES ? { title: 'Shop' } : { href: null }} />
      <Tabs.Screen name="profile" options={{ title: 'You' }} />
      <Tabs.Screen name="discover" options={{ href: null }} />
      <Tabs.Screen name="feed" options={{ href: null }} />
      <Tabs.Screen name="explore" options={{ href: null }} />
      <Tabs.Screen name="events" options={PAID_FEATURES ? { href: null } : { title: 'Sessions' }} />
      <Tabs.Screen name="rankings" options={PAID_FEATURES ? { href: null } : { title: 'Rankings' }} />
    </Tabs>
  );
}

function PillBar({ state, navigation }: { state: { index: number; routes: { key: string; name: string }[] }; navigation: { navigate: (name: string) => void } }) {
  const insets = useSafeAreaInsets();
  const { requireAuth } = useAuthGate();
  const current = state.routes[state.index]?.name;
  const item = (entry: Tab) => {
    const on = current === entry.name;
    return (
      <PressScale
        key={entry.name}
        accessibilityRole="tab"
        accessibilityLabel={entry.label}
        accessibilityState={{ selected: on }}
        haptic="select"
        scaleTo={0.92}
        onPress={() => navigation.navigate(entry.name)}
        style={styles.item}
      >
        <View style={[styles.iconWrap, on && styles.iconWrapOn]}>
          <Ionicons name={on ? entry.iconOn : entry.icon} size={21} color={on ? colors.brand : colors.muted} />
        </View>
        <Text style={[styles.label, on && styles.labelOn]}>{entry.label}</Text>
      </PressScale>
    );
  };
  return (
    <View style={[styles.wrap, { bottom: Math.max(insets.bottom, 12) + 6 }]} pointerEvents="box-none">
      <View style={styles.pill}>
        {LEFT.map(item)}
        <PressScale
          accessibilityRole="button"
          accessibilityLabel="Create"
          scaleTo={0.9}
          onPress={() => requireAuth(() => router.push('/(main)/create'))}
          style={styles.plus}
        >
          <Ionicons name="add" size={30} color={colors.primaryInk} />
        </PressScale>
        {RIGHT.map(item)}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.94)',
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(17, 19, 17, 0.06)',
    ...(Platform.OS === 'web' ? ({ backdropFilter: 'blur(18px)', WebkitBackdropFilter: 'blur(18px)' } as ViewStyle) : null),
    paddingHorizontal: 8,
    paddingVertical: 6,
    gap: 2,
    width: '92%',
    maxWidth: 460,
    shadowColor: colors.text,
    shadowOpacity: 0.12,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
  item: { flex: 1, alignItems: 'center', gap: 2, paddingVertical: 2 },
  iconWrap: { paddingHorizontal: 14, paddingVertical: 4, borderRadius: 999 },
  iconWrapOn: { backgroundColor: colors.lime },
  label: { ...text(12, '600', colors.muted) },
  labelOn: { ...text(12, '800', colors.brand) },
  plus: { width: 52, height: 52, borderRadius: 26, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', marginHorizontal: 4, ...glow },
});
