import { StyleSheet, Text, View } from 'react-native';
import { type Badge, type Streak, streakNudge } from '../domain/streaks';
import { Icon, type IconName } from './components';
import { FadeIn } from './motion';
import { colors, glow, heading, kicker, lift, text } from './theme';

function weekLabel(week: string): string {
  return new Intl.DateTimeFormat('en-PH', { timeZone: 'UTC', month: 'short', day: 'numeric' }).format(new Date(`${week}T00:00:00Z`));
}

/** The weekly streak: a flame, the number of weeks, and the last eight weeks as a strip. */
export function StreakCard({ streak }: { streak: Streak }) {
  const alive = streak.weeks > 0;
  return (
    <View
      accessible
      accessibilityLabel={`${streak.weeks}-week streak. ${streakNudge(streak)} Best streak ${streak.best} weeks.`}
      style={[styles.streak, alive && styles.streakOn]}
    >
      <View style={styles.streakTop}>
        <View style={[styles.flame, alive && styles.flameOn, alive && glow]}>
          <Icon name={alive ? 'flame' : 'flame-outline'} size={30} color={alive ? colors.primaryInk : colors.muted} />
        </View>
        <View style={styles.flex}>
          <Text style={kicker(alive ? colors.brand : colors.muted)}>Weekly streak</Text>
          <Text style={heading(40, alive ? colors.text : colors.muted)}>
            {streak.weeks} {streak.weeks === 1 ? 'week' : 'weeks'}
          </Text>
        </View>
        <View style={styles.best}>
          <Text style={kicker()}>Best</Text>
          <Text style={heading(24)}>{streak.best}</Text>
        </View>
      </View>
      <View style={styles.strip}>
        {streak.recent.map((week) => (
          <View key={week.week} style={styles.weekCol}>
            <View style={[styles.weekDot, week.active && styles.weekDotOn, week.current && !week.active && styles.weekDotNow]}>
              {week.active ? <Icon name="checkmark" size={14} color={colors.primaryInk} /> : null}
            </View>
            <Text style={[styles.weekText, week.current && styles.weekTextNow]}>{week.current ? 'Now' : weekLabel(week.week)}</Text>
          </View>
        ))}
      </View>
      <Text style={styles.nudge}>{streakNudge(streak)}</Text>
    </View>
  );
}

function BadgeTile({ badge, index }: { badge: Badge; index: number }) {
  const progress = badge.goal ? badge.value / badge.goal : 0;
  return (
    <FadeIn delay={index * 40} style={styles.tileWrap}>
      <View
        accessible
        accessibilityLabel={`${badge.title}. ${badge.detail}. ${badge.earned ? 'Earned.' : `${Math.floor(badge.value)} of ${badge.goal}.`}`}
        style={[styles.tile, badge.earned && styles.tileOn]}
      >
        <View style={[styles.medal, badge.earned ? [styles.medalOn, glow] : null]}>
          <Icon name={(badge.earned ? badge.icon : `${badge.icon}-outline`) as IconName} size={24} color={badge.earned ? colors.primaryInk : colors.muted} />
        </View>
        <Text style={[styles.tileTitle, !badge.earned && styles.tileTitleOff]} numberOfLines={1}>
          {badge.title}
        </Text>
        {badge.earned ? (
          <Text style={styles.earned}>Earned</Text>
        ) : (
          <>
            <View style={styles.bar}>
              <View style={[styles.barFill, { width: `${Math.max(progress * 100, 4)}%` }]} />
            </View>
            <Text style={styles.tileDetail} numberOfLines={2}>
              {badge.detail}
            </Text>
          </>
        )}
      </View>
    </FadeIn>
  );
}

export function BadgeGrid({ items }: { items: Badge[] }) {
  return (
    <View style={styles.grid}>
      {items.map((badge, index) => (
        <BadgeTile key={badge.id} badge={badge} index={index} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  streak: { backgroundColor: colors.bgRaised, borderRadius: 22, borderWidth: 1, borderColor: colors.line, padding: 16, gap: 14, ...lift },
  streakOn: { backgroundColor: colors.panel, borderColor: colors.panelLine },
  streakTop: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  flame: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bgSunken },
  flameOn: { backgroundColor: colors.primary },
  best: { alignItems: 'flex-end' },
  strip: { flexDirection: 'row', justifyContent: 'space-between' },
  weekCol: { alignItems: 'center', gap: 6, flex: 1 },
  weekDot: { width: 26, height: 26, borderRadius: 13, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.bgSunken, alignItems: 'center', justifyContent: 'center' },
  weekDotOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  weekDotNow: { borderColor: colors.brand, borderStyle: 'dashed' },
  weekText: { ...text(12, '600', colors.muted) },
  weekTextNow: { color: colors.brand, fontWeight: '800' },
  nudge: { ...text(14, '600', colors.text), lineHeight: 20 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -5 },
  tileWrap: { width: '33.333%', padding: 5 },
  tile: { backgroundColor: colors.bgRaised, borderRadius: 18, borderWidth: 1, borderColor: colors.line, padding: 12, gap: 8, alignItems: 'center', minHeight: 150 },
  tileOn: { borderColor: colors.panelLine, backgroundColor: colors.panel },
  medal: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bgSunken, borderWidth: 1, borderColor: colors.line },
  medalOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  tileTitle: { ...text(13, '800'), textAlign: 'center' },
  tileTitleOff: { color: colors.muted },
  earned: { ...kicker(colors.brand) },
  bar: { alignSelf: 'stretch', height: 4, borderRadius: 2, backgroundColor: colors.bgSunken, overflow: 'hidden' },
  barFill: { height: 4, borderRadius: 2, backgroundColor: colors.brand },
  tileDetail: { ...text(12, '500', colors.muted), textAlign: 'center', lineHeight: 16 },
});
