import { useRef } from 'react';
import { Animated, Platform, StyleSheet, Text, View } from 'react-native';
import { KUDOS, type KudosKind, type KudosPerson, type KudosSummary, reliabilityLine } from '../domain/kudos';
import { Avatar, Icon, type IconName } from './components';
import { PressScale, tapFeedback } from './motion';
import { colors, glow, heading, kicker, lift, text } from './theme';

const native = Platform.OS !== 'web';

function KudosChip({ kind, label, icon, on, disabled, onPress }: { kind: KudosKind; label: string; icon: IconName; on: boolean; disabled: boolean; onPress: () => void }) {
  const pop = useRef(new Animated.Value(1)).current;
  return (
    <Animated.View style={{ transform: [{ scale: pop }] }}>
      <PressScale
        haptic="none"
        accessibilityRole="checkbox"
        accessibilityState={{ checked: on, disabled }}
        accessibilityLabel={label}
        disabled={disabled}
        onPress={() => {
          if (!on) {
            tapFeedback('success');
            Animated.sequence([
              Animated.spring(pop, { toValue: 1.15, useNativeDriver: native, speed: 50, bounciness: 12 }),
              Animated.spring(pop, { toValue: 1, useNativeDriver: native, speed: 30, bounciness: 8 }),
            ]).start();
          } else tapFeedback('select');
          onPress();
        }}
        style={[styles.chip, on && styles.chipOn, on && glow]}
        testID={`kudos-${kind}`}
      >
        <Icon name={(on ? icon : `${icon}-outline`) as IconName} size={15} color={on ? colors.primaryInk : colors.text} />
        <Text style={[styles.chipText, on && styles.chipTextOn]}>{label}</Text>
      </PressScale>
    </Animated.View>
  );
}

/** Everyone you played with, each with three kudos to give. Tap again to take one back. */
export function KudosGiver({ people, busy, onToggle }: { people: KudosPerson[]; busy: string | null; onToggle: (person: KudosPerson, kind: KudosKind) => void }) {
  return (
    <View style={styles.giver}>
      {people.map((person) => (
        <View key={person.userId} style={styles.person}>
          <View style={styles.personHead}>
            <Avatar name={person.displayName} color={person.avatarColor} size={36} />
            <View style={styles.flex}>
              <Text style={styles.name}>{person.displayName}</Text>
              <Text style={styles.meta}>{person.given.length ? `${person.given.length} kudos from you` : `@${person.username}`}</Text>
            </View>
          </View>
          <View style={styles.chips}>
            {KUDOS.map((item) => (
              <KudosChip
                key={item.kind}
                kind={item.kind}
                label={item.label}
                icon={item.icon}
                on={person.given.includes(item.kind)}
                disabled={busy === `${person.userId}:${item.kind}`}
                onPress={() => onToggle(person, item.kind)}
              />
            ))}
          </View>
        </View>
      ))}
    </View>
  );
}

/** Kudos a player got, and the reliability line that comes from them. */
export function KudosSummaryCard({ summary }: { summary: KudosSummary }) {
  return (
    <View style={styles.summary} accessible accessibilityLabel={`Kudos: ${KUDOS.map((item) => `${summary.byKind[item.kind]} ${item.label}`).join(', ')}. ${reliabilityLine(summary)}`}>
      <View style={styles.tiles}>
        {KUDOS.map((item) => {
          const count = summary.byKind[item.kind];
          return (
            <View key={item.kind} style={styles.tile}>
              <Icon name={(count ? item.icon : `${item.icon}-outline`) as IconName} size={20} color={count ? colors.brand : colors.muted} />
              <Text style={heading(30, count ? colors.text : colors.muted)}>{count}</Text>
              <Text style={kicker()}>{item.label}</Text>
            </View>
          );
        })}
      </View>
      <View style={styles.reliable}>
        <Icon name="shield-checkmark" size={16} color={summary.byKind.on_time ? colors.brand : colors.muted} />
        <Text style={styles.reliableText}>{reliabilityLine(summary)}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  giver: { gap: 10 },
  person: { backgroundColor: colors.bgRaised, borderRadius: 18, borderWidth: 1, borderColor: colors.line, padding: 12, gap: 10 },
  personHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  name: { ...text(15, '800') },
  meta: { ...text(13, '500', colors.muted) },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderColor: colors.line, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8, backgroundColor: colors.bgRaised },
  chipOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { ...text(13, '700') },
  chipTextOn: { color: colors.primaryInk, fontWeight: '800' },
  summary: { backgroundColor: colors.bgRaised, borderRadius: 20, borderWidth: 1, borderColor: colors.line, padding: 14, gap: 12, ...lift },
  tiles: { flexDirection: 'row', gap: 8 },
  tile: { flex: 1, alignItems: 'flex-start', gap: 4, backgroundColor: colors.bgSunken, borderRadius: 14, padding: 12 },
  reliable: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  reliableText: { ...text(14, '600'), flex: 1 },
});
