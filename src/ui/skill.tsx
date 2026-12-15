import { StyleSheet, Text, View } from 'react-native';
import { type Fit, fitLine, LEVEL_HINT, LEVEL_LABEL, levelFit, PLAYER_LEVELS, type PlayerLevel, type Skills } from '../domain/skill';
import { SPORT_LABEL } from '../domain/sports';
import type { SkillLevel, Sport } from '../domain/types';
import { Icon, type IconName } from './components';
import { PressScale } from './motion';
import { colors, kicker, text } from './theme';

/** Three bars, filled up to the level, like a signal meter. */
export function LevelBars({ level, size = 12 }: { level: PlayerLevel; size?: number }) {
  const filled = PLAYER_LEVELS.indexOf(level) + 1;
  return (
    <View style={styles.bars} accessibilityElementsHidden importantForAccessibility="no">
      {PLAYER_LEVELS.map((item, index) => (
        <View key={item} style={[styles.bar, { height: size * (0.5 + index * 0.25), width: size / 3 }, index < filled && styles.barOn]} />
      ))}
    </View>
  );
}

/** One row per sport with a three-way level picker. Picking the current level again clears it. */
export function SkillPicker({ sports, value, onChange }: { sports: Sport[]; value: Skills; onChange: (next: Skills) => void }) {
  if (sports.length === 0) return <Text style={styles.empty}>Pick your sports above, then set a level for each.</Text>;
  return (
    <View style={styles.picker}>
      {sports.map((sport) => {
        const current = value[sport];
        return (
          <View key={sport} style={styles.sportRow}>
            <View style={styles.sportHead}>
              <Text style={styles.sport}>{SPORT_LABEL[sport]}</Text>
              <Text style={styles.hint}>{current ? LEVEL_HINT[current] : 'Not set'}</Text>
            </View>
            <View style={styles.segment} accessibilityRole="radiogroup" accessibilityLabel={`${SPORT_LABEL[sport]} level`}>
              {PLAYER_LEVELS.map((level) => {
                const on = current === level;
                return (
                  <PressScale
                    key={level}
                    haptic="select"
                    accessibilityRole="radio"
                    accessibilityState={{ selected: on }}
                    accessibilityLabel={`${SPORT_LABEL[sport]}: ${LEVEL_LABEL[level]}`}
                    onPress={() => {
                      const next = { ...value };
                      if (on) delete next[sport];
                      else next[sport] = level;
                      onChange(next);
                    }}
                    style={[styles.option, on && styles.optionOn]}
                  >
                    <LevelBars level={level} size={12} />
                    <Text style={[styles.optionText, on && styles.optionTextOn]}>{LEVEL_LABEL[level]}</Text>
                  </PressScale>
                );
              })}
            </View>
          </View>
        );
      })}
    </View>
  );
}

/** The levels someone set, as small chips. Nothing at all when they set none. */
export function SkillChips({ skills, sports }: { skills: Skills; sports: Sport[] }) {
  const shown = [...new Set([...sports, ...(Object.keys(skills) as Sport[])])].filter((sport) => skills[sport]);
  if (shown.length === 0) return null;
  return (
    <View style={styles.chips}>
      {shown.map((sport) => (
        <View key={sport} style={styles.chip} accessible accessibilityLabel={`${SPORT_LABEL[sport]}, ${LEVEL_LABEL[skills[sport]!]}, self-rated`}>
          <LevelBars level={skills[sport]!} size={11} />
          <Text style={styles.chipSport}>{SPORT_LABEL[sport]}</Text>
          <Text style={styles.chipLevel}>{LEVEL_LABEL[skills[sport]!]}</Text>
        </View>
      ))}
    </View>
  );
}

const FIT_ICON: Record<Fit, IconName> = {
  match: 'checkmark-circle',
  'step-up': 'trending-up',
  relaxed: 'leaf-outline',
  'big-jump': 'alert-circle-outline',
};

/** How a session fits your level, on the session page. */
export function FitNote({ eventLevel, mine }: { eventLevel: SkillLevel; mine: PlayerLevel | undefined }) {
  const fit = levelFit(eventLevel, mine);
  if (!fit || !mine) return null;
  const tone = fit === 'match' ? colors.brand : fit === 'big-jump' ? colors.warn : colors.text;
  return (
    <View style={[styles.fit, fit === 'match' && styles.fitMatch]}>
      <Icon name={FIT_ICON[fit]} size={20} color={tone} />
      <View style={styles.fitBody}>
        <Text style={kicker(tone)}>{eventLevel === 'all' ? 'All levels' : `${LEVEL_LABEL[eventLevel]} session`}</Text>
        <Text style={styles.fitText}>{fitLine(fit, eventLevel, mine)}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bars: { flexDirection: 'row', alignItems: 'flex-end', gap: 2 },
  bar: { borderRadius: 1, backgroundColor: colors.line },
  barOn: { backgroundColor: colors.brand },
  empty: { ...text(13, '500', colors.muted) },
  picker: { gap: 14 },
  sportRow: { gap: 8 },
  sportHead: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 8 },
  sport: { ...text(15, '800') },
  hint: { ...text(12, '600', colors.muted) },
  segment: { flexDirection: 'row', backgroundColor: colors.bgRaised, borderRadius: 14, borderWidth: 1, borderColor: colors.line, padding: 4, gap: 4 },
  option: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 10, borderRadius: 10 },
  optionOn: { backgroundColor: colors.lime },
  optionText: { ...text(13, '700', colors.muted) },
  optionTextOn: { color: colors.limeInk },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.bgRaised, borderWidth: 1, borderColor: colors.line, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 7 },
  chipSport: { ...text(13, '800') },
  chipLevel: { ...text(13, '600', colors.muted) },
  fit: { flexDirection: 'row', gap: 12, alignItems: 'flex-start', backgroundColor: colors.bgRaised, borderRadius: 16, borderWidth: 1, borderColor: colors.line, padding: 14 },
  fitMatch: { backgroundColor: colors.panel, borderColor: colors.panelLine },
  fitBody: { flex: 1, gap: 3 },
  fitText: { ...text(14, '600'), lineHeight: 20 },
});
