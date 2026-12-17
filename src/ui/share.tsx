import { LinearGradient } from 'expo-linear-gradient';
import { forwardRef } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { resultStats } from '../domain/share';
import type { Post } from '../domain/types';
import { BrandLockup, WaveMark } from './brand';
import { RemoteImage } from './meetups';
import { colors, heading, kicker, text } from './theme';

export type CardStyle = 'photo' | 'clean';

function cardDate(iso: string): string {
  return new Intl.DateTimeFormat('en-PH', { timeZone: 'Asia/Manila', month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(iso)).toUpperCase();
}

/**
 * A 4:5 result card made to be shared, like the ones runners post from Strava or Nike Run Club.
 * The ref goes on the outer View so the screen can turn it into a picture.
 */
export const ResultCard = forwardRef<View, { post: Post; look: CardStyle; width: number }>(function ResultCard({ post, look, width }, ref) {
  const result = resultStats(post);
  const photo = look === 'photo' ? post.media[0]?.url ?? null : null;
  const scale = width / 360;
  return (
    <View
      ref={ref}
      collapsable={false}
      accessible
      accessibilityLabel={`Result card: ${result.headline} ${result.unit.toLowerCase()}, ${result.stats.map((stat) => `${stat.label} ${stat.value}`).join(', ')}, by ${post.author.displayName}`}
      style={[styles.card, { width, height: width * 1.25 }]}
    >
      {photo ? (
        <>
          <RemoteImage url={photo} style={StyleSheet.absoluteFill} label="" />
          <LinearGradient colors={['rgba(10,11,10,0.55)', 'rgba(10,11,10,0.05)', 'rgba(10,11,10,0.92)']} locations={[0, 0.35, 0.8]} style={StyleSheet.absoluteFill} />
        </>
      ) : (
        <View style={[StyleSheet.absoluteFill, styles.clean]}>
          <View style={styles.bigWave}>
            <WaveMark width={width * 1.3} color={colors.panelLine} />
          </View>
        </View>
      )}
      <View style={[styles.inner, { padding: 22 * scale }]}>
        <View style={styles.top}>
          <BrandLockup color={colors.primary} />
          <Text style={styles.date}>{cardDate(post.createdAt)}</Text>
        </View>
        <View style={styles.bottom}>
          <Text style={kicker(colors.primary)}>{result.sport}</Text>
          <View style={styles.numberRow}>
            <Text style={[heading(Math.round(112 * scale), colors.onDark), styles.number]} numberOfLines={1} adjustsFontSizeToFit>
              {result.headline}
            </Text>
            <Text style={[heading(Math.round(30 * scale), colors.primary), styles.unit]}>{result.unit}</Text>
          </View>
          <View style={styles.stats}>
            {result.stats.map((stat) => (
              <View key={stat.label} style={styles.stat}>
                <Text style={styles.statLabel}>{stat.label}</Text>
                <Text style={[heading(Math.round(22 * scale), colors.onDark)]} numberOfLines={1}>
                  {stat.value}
                </Text>
              </View>
            ))}
          </View>
          <View style={styles.rule} />
          <View style={styles.footer}>
            <Text style={styles.name} numberOfLines={1}>
              {post.author.displayName}
            </Text>
            <Text style={styles.note}>Self-logged</Text>
          </View>
        </View>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  // The card is a poster for other apps, so it stays dark with lime whatever the app theme is.
  card: { borderRadius: 24, overflow: 'hidden', backgroundColor: colors.panel, borderWidth: 1, borderColor: colors.line },
  clean: { backgroundColor: colors.panel },
  bigWave: { position: 'absolute', left: '-20%', top: '30%', opacity: 0.9 },
  inner: { flex: 1, justifyContent: 'space-between' },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  date: { ...text(12, '800', colors.onDarkMuted), letterSpacing: 1.5 },
  bottom: { gap: 6 },
  numberRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  number: { flexShrink: 1 },
  unit: { marginBottom: 14 },
  stats: { flexDirection: 'row', gap: 22, marginTop: 4 },
  stat: { gap: 2 },
  statLabel: { ...kicker(colors.onDarkMuted) },
  rule: { height: 1, backgroundColor: 'rgba(255,255,255,0.18)', marginTop: 12 },
  footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  name: { ...text(15, '800', colors.onDark), flexShrink: 1 },
  note: { ...text(12, '700', colors.onDarkMuted), letterSpacing: 1 },
});
