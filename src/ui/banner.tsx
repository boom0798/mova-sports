import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { WaveMark } from './brand';
import { Icon } from './components';
import { PressScale } from './motion';
import { colors, heading, kicker, lift, text } from './theme';

type IconName = Parameters<typeof Icon>[0]['name'];

/**
 * An orange banner in Strava orange, for the one thing on a screen worth calling out.
 * `orange` is the full banner with near-black text; `soft` is a pale orange card for smaller asks.
 * Keep it to one banner per screen so it stays special.
 */
export function Banner({
  title,
  kicker: eyebrow,
  body,
  icon,
  tone = 'orange',
  size = 'large',
  onPress,
  accessibilityLabel,
  children,
}: {
  title: string;
  kicker?: string;
  body?: string;
  icon?: IconName;
  tone?: 'orange' | 'soft';
  size?: 'large' | 'compact';
  onPress?: () => void;
  accessibilityLabel?: string;
  children?: ReactNode;
}) {
  const soft = tone === 'soft';
  const inner = (
    <>
      {soft ? null : (
        <View style={styles.mark} pointerEvents="none">
          <WaveMark width={size === 'large' ? 300 : 220} color="rgba(17, 19, 17, 0.12)" />
        </View>
      )}
      <View style={styles.row}>
        {icon ? (
          <View style={[styles.iconWrap, soft ? styles.iconSoft : styles.iconOrange]}>
            <Icon name={icon} size={22} color={soft ? colors.orangeInk : colors.orange} />
          </View>
        ) : null}
        <View style={styles.flex}>
          {eyebrow ? <Text style={[styles.kicker, soft && styles.kickerSoft]}>{eyebrow}</Text> : null}
          <Text style={[size === 'large' ? styles.title : styles.titleCompact, soft && styles.titleSoft]}>{title}</Text>
          {body ? <Text style={[styles.body, soft && styles.bodySoft]}>{body}</Text> : null}
        </View>
        {onPress ? <Icon name="chevron-forward" size={20} color={soft ? colors.orangeText : colors.orangeInk} /> : null}
      </View>
      {children ? <View style={styles.actions}>{children}</View> : null}
    </>
  );
  const style = [styles.banner, soft ? styles.soft : styles.orange, size === 'compact' && styles.compact];
  if (onPress) {
    return (
      <PressScale accessibilityRole="button" accessibilityLabel={accessibilityLabel ?? [title, body].filter(Boolean).join('. ')} onPress={onPress} style={style}>
        {inner}
      </PressScale>
    );
  }
  return (
    <View accessibilityLabel={accessibilityLabel} style={style}>
      {inner}
    </View>
  );
}

const styles = StyleSheet.create({
  banner: { borderRadius: 24, padding: 18, gap: 14, overflow: 'hidden' },
  orange: { backgroundColor: colors.orange, ...lift },
  soft: { backgroundColor: colors.orangeSoft, borderWidth: 1, borderColor: colors.orangeLine },
  compact: { paddingVertical: 14, gap: 10 },
  mark: { position: 'absolute', right: -60, bottom: -14, transform: [{ rotate: '-8deg' }] },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  flex: { flex: 1, gap: 4 },
  iconWrap: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center' },
  iconOrange: { backgroundColor: colors.orangeInk },
  iconSoft: { backgroundColor: colors.orange },
  kicker: { ...kicker(colors.orangeInk) },
  kickerSoft: { color: colors.orangeText },
  title: { ...heading(28, colors.orangeInk) },
  titleCompact: { ...heading(21, colors.orangeInk) },
  titleSoft: { color: colors.text },
  body: { ...text(14, '600', colors.orangeInk), lineHeight: 20 },
  bodySoft: { color: colors.muted, fontWeight: '500' },
  actions: { flexDirection: 'row', gap: 10 },
});
