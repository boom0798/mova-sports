import { Ionicons } from '@expo/vector-icons';
import { router, Tabs } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuthGate } from '../../../src/state/AuthGate';
import { colors, text } from '../../../src/ui/theme';

type IconName = keyof typeof Ionicons.glyphMap;

const LEFT: { name: string; label: string; icon: IconName; iconOn: IconName }[] = [
  { name: 'index', label: 'Home', icon: 'home-outline', iconOn: 'home' },
  { name: 'courts', label: 'Courts', icon: 'calendar-outline', iconOn: 'calendar' },
];
const RIGHT: typeof LEFT = [
  { name: 'shop', label: 'Shop', icon: 'bag-handle-outline', iconOn: 'bag-handle' },
  { name: 'profile', label: 'You', icon: 'person-circle-outline', iconOn: 'person-circle' },
];

export default function TabsLayout() {
  return (
    <Tabs
      tabBar={(props) => <PillBar {...props} />}
      screenOptions={{ headerShown: false, tabBarStyle: { display: 'none' } }}
    >
      <Tabs.Screen name="index" options={{ title: 'Home' }} />
      <Tabs.Screen name="courts" options={{ title: 'Courts' }} />
      <Tabs.Screen name="shop" options={{ title: 'Shop' }} />
      <Tabs.Screen name="profile" options={{ title: 'You' }} />
      <Tabs.Screen name="discover" options={{ href: null }} />
      <Tabs.Screen name="feed" options={{ href: null }} />
      <Tabs.Screen name="explore" options={{ href: null }} />
      <Tabs.Screen name="events" options={{ href: null }} />
      <Tabs.Screen name="rankings" options={{ href: null }} />
    </Tabs>
  );
}

function PillBar({ state, navigation }: { state: { index: number; routes: { key: string; name: string }[] }; navigation: { navigate: (name: string) => void } }) {
  const insets = useSafeAreaInsets();
  const { requireAuth } = useAuthGate();
  const current = state.routes[state.index]?.name;
  const item = (entry: (typeof LEFT)[number]) => {
    const on = current === entry.name;
    return (
      <Pressable
        key={entry.name}
        accessibilityRole="tab"
        accessibilityLabel={entry.label}
        accessibilityState={{ selected: on }}
        onPress={() => navigation.navigate(entry.name)}
        style={styles.item}
      >
        <View style={[styles.iconWrap, on && styles.iconWrapOn]}>
          <Ionicons name={on ? entry.iconOn : entry.icon} size={20} color={colors.text} />
        </View>
        <Text style={[styles.label, on && styles.labelOn]}>{entry.label}</Text>
      </Pressable>
    );
  };
  return (
    <View style={[styles.wrap, { bottom: Math.max(insets.bottom, 12) + 6 }]} pointerEvents="box-none">
      <View style={styles.pill}>
        {LEFT.map(item)}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Create"
          onPress={() => requireAuth(() => router.push('/(main)/create'))}
          style={styles.plus}
        >
          <Ionicons name="add" size={30} color={colors.brand} />
        </Pressable>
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
    backgroundColor: colors.bgRaised,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: 8,
    paddingVertical: 6,
    gap: 2,
    width: '92%',
    maxWidth: 460,
    shadowColor: colors.text,
    shadowOpacity: 0.1,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
  item: { flex: 1, alignItems: 'center', gap: 2, paddingVertical: 2 },
  iconWrap: { paddingHorizontal: 14, paddingVertical: 4, borderRadius: 999 },
  iconWrapOn: { backgroundColor: colors.lime },
  label: { ...text(12, '600', colors.muted) },
  labelOn: { ...text(12, '800', colors.text) },
  plus: { width: 52, height: 52, borderRadius: 26, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', marginHorizontal: 4 },
});
