import { Ionicons } from '@expo/vector-icons';
import type { ComponentProps } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { homeBaseLabel, levelLabel } from '../domain/groups';
import type { Community, GroupKind } from '../domain/types';
import { colors, kicker, text } from './theme';

type IconName = ComponentProps<typeof Ionicons>['name'];

export const GROUP_KINDS: { value: GroupKind; label: string; icon: IconName; body: string }[] = [
  { value: 'club', label: 'Club', icon: 'people', body: 'Anyone into the sport, like a run club or a weekend hiking group.' },
  { value: 'team', label: 'Team', icon: 'shield', body: 'A roster that trains and plays together, like a league team.' },
  { value: 'organization', label: 'Organization', icon: 'business', body: 'A company, school or association with its own members.' },
];

export function kindMeta(kind: GroupKind) {
  return GROUP_KINDS.find((item) => item.value === kind) ?? GROUP_KINDS[0]!;
}

/** "Team" or "Organization" as a small dark tag, so people can tell a roster from an open club at a glance. */
export function GroupKindBadge({ kind, onPhoto }: { kind: GroupKind; onPhoto?: boolean }) {
  const meta = kindMeta(kind);
  return (
    <View style={[styles.badge, onPhoto ? styles.badgePhoto : null]}>
      <Ionicons name={meta.icon} size={13} color={onPhoto ? colors.onDark : colors.orangeInk} />
      <Text style={[styles.badgeText, onPhoto ? styles.badgeTextPhoto : null]}>{meta.label}</Text>
    </View>
  );
}

/** Where and when a group meets, who it suits, and how to get in, set large like the key places on a post. */
export function GroupDetails({ group }: { group: Pick<Community, 'sport' | 'homeBase' | 'schedule' | 'level' | 'joinPolicy'> }) {
  const rows: { icon: IconName; label: string; value: string }[] = [];
  if (group.homeBase) rows.push({ icon: 'location-outline', label: homeBaseLabel(group.sport), value: group.homeBase });
  if (group.schedule) rows.push({ icon: 'time-outline', label: 'Usually meets', value: group.schedule });
  rows.push({ icon: 'speedometer-outline', label: 'Level', value: levelLabel(group.level) });
  rows.push({ icon: group.joinPolicy === 'request' ? 'lock-closed-outline' : 'enter-outline', label: 'Joining', value: group.joinPolicy === 'request' ? 'Ask to join, an organizer lets you in' : 'Anyone can join' });
  return (
    <View style={styles.details}>
      {rows.map((row) => (
        <View key={row.label} style={styles.detail} accessible accessibilityLabel={`${row.label}: ${row.value}`}>
          <View style={styles.detailIcon}>
            <Ionicons name={row.icon} size={18} color={colors.orangeInk} />
          </View>
          <View style={styles.flex}>
            <Text style={styles.detailLabel}>{row.label}</Text>
            <Text style={styles.detailValue}>{row.value}</Text>
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, gap: 2 },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start', backgroundColor: colors.orange, borderRadius: 999, paddingHorizontal: 9, paddingVertical: 3 },
  badgePhoto: { backgroundColor: colors.scrim },
  badgeText: { ...text(12, '800', colors.orangeInk) },
  badgeTextPhoto: { color: colors.onDark },
  details: { backgroundColor: colors.orangeSoft, borderWidth: 1, borderColor: colors.orangeLine, borderRadius: 16, padding: 12, gap: 10 },
  detail: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  detailIcon: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.orange, alignItems: 'center', justifyContent: 'center' },
  detailLabel: { ...kicker(colors.orangeText) },
  detailValue: { ...text(15, '800'), lineHeight: 20 },
});
