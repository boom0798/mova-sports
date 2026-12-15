import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, Text, View } from 'react-native';
import { priceLabel } from '../domain/pricing';
import { SPORT_LABEL } from '../domain/sports';
import { targetWeekLabel, ticketDate } from '../domain/series';
import { isLive, seatStatus } from '../domain/ticket';
import type { EventItem } from '../domain/types';
import { Icon } from './components';
import { RemoteImage } from './meetups';
import { PressScale } from './motion';
import { colors, heading, kicker, lift, text } from './theme';

/** An event as a ticket: photo on top, a lime date stub, and how full it is. */
export function TicketCard({ event, onPress, compact = false }: { event: EventItem; onPress: () => void; compact?: boolean }) {
  const when = ticketDate(event);
  const timeLine = event.dateTbd ? `${targetWeekLabel(event.startsAt, event.timezone)} · date TBD` : when.time;
  const whenSpoken = event.dateTbd ? `date to be decided, ${targetWeekLabel(event.startsAt, event.timezone).replace('Week', 'week')}` : `${when.weekday} ${when.day} ${when.month} at ${when.time}`;
  const seats = seatStatus(event);
  const price = priceLabel(event.pricePhp, event.pricingType);
  const live = isLive(event);
  // Coral is kept for what is urgent: a game being played now and the last few spots.
  const barColor = seats.tone === 'full' || seats.tone === 'low' ? colors.coral : colors.brand;
  return (
    <PressScale
      accessibilityRole="button"
      accessibilityLabel={`${live ? 'Live now, ' : ''}${event.seriesId ? 'Weekly, ' : ''}${event.title}, ${whenSpoken}, ${event.locationName}, ${price}, ${seats.label}`}
      onPress={onPress}
      style={[styles.card, compact && styles.compact]}
    >
      <View style={[styles.hero, compact && styles.heroCompact]}>
        <RemoteImage url={event.coverUrl} style={StyleSheet.absoluteFillObject} label={`${event.title} photo`} />
        <LinearGradient colors={['rgba(5,6,5,0.05)', 'rgba(5,6,5,0.25)', 'rgba(5,6,5,0.92)']} locations={[0, 0.45, 1]} style={StyleSheet.absoluteFillObject} />
        <View style={styles.heroTop}>
          <View style={styles.heroTags}>
            {live ? (
              <View style={[styles.glass, styles.live]}>
                <View style={styles.liveDot} />
                <Text style={[styles.glassText, styles.liveText]}>LIVE</Text>
              </View>
            ) : null}
            <View style={styles.glass}>
              <Text style={styles.glassText}>{SPORT_LABEL[event.sport]}</Text>
            </View>
            {event.seriesId ? (
              <View style={styles.glass}>
                <Icon name="repeat" size={13} color={colors.limeInk} />
                <Text style={[styles.glassText, styles.weeklyText]}>Weekly</Text>
              </View>
            ) : null}
          </View>
          <View style={[styles.glass, price === 'Free' ? styles.free : null]}>
            <Text style={[styles.glassText, price === 'Free' ? styles.freeText : null]}>{price}</Text>
          </View>
        </View>
        <Text style={[styles.title, compact && styles.titleCompact]} numberOfLines={2}>
          {event.title}
        </Text>
      </View>
      <View style={styles.stubRow}>
        <View style={styles.date}>
          <Text style={styles.dateWeek}>{when.weekday}</Text>
          <Text style={[styles.dateDay, event.dateTbd && styles.dateTbd]}>{when.day}</Text>
          <Text style={styles.dateMonth}>{when.month}</Text>
        </View>
        <View style={styles.perforation}>
          <View style={[styles.notch, styles.notchTop]} />
          <View style={styles.dash} />
          <View style={[styles.notch, styles.notchBottom]} />
        </View>
        <View style={styles.details}>
          <View style={styles.line}>
            <Icon name={event.dateTbd ? 'help-circle-outline' : 'time-outline'} size={15} color={colors.muted} />
            <Text style={styles.meta} numberOfLines={1}>
              {timeLine}
            </Text>
          </View>
          <View style={styles.line}>
            <Icon name="location-outline" size={15} color={colors.muted} />
            <Text style={styles.meta} numberOfLines={1}>
              {event.locationName}
            </Text>
          </View>
          <View style={styles.bar} accessibilityElementsHidden>
            <View style={[styles.barFill, { width: `${Math.round(seats.filled * 100)}%`, backgroundColor: barColor }]} />
          </View>
          <Text style={[styles.status, seats.tone === 'mine' && styles.statusMine, seats.tone === 'full' && styles.statusFull, seats.tone === 'low' && styles.statusLow]}>
            {seats.label}
          </Text>
        </View>
      </View>
    </PressScale>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.bgRaised, borderRadius: 24, borderWidth: 1, borderColor: colors.line, overflow: 'hidden', ...lift },
  compact: { width: 272 },
  hero: { height: 176, justifyContent: 'space-between', padding: 14, backgroundColor: colors.photoBg, overflow: 'hidden' },
  heroCompact: { height: 148 },
  heroTop: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  heroTags: { flexDirection: 'row', gap: 6 },
  glass: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(10, 11, 10, 0.6)', borderColor: 'rgba(242,240,234,0.14)', borderWidth: 1, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5 },
  live: { backgroundColor: colors.coralSoft, borderColor: colors.coral },
  liveDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.coral },
  liveText: { color: colors.coral, letterSpacing: 1 },
  glassText: { ...text(12, '700', colors.onDark), letterSpacing: 0.3 },
  free: { backgroundColor: colors.primary, borderColor: colors.primary },
  freeText: { color: colors.primaryInk },
  title: { ...heading(30, colors.onDark) },
  titleCompact: { ...heading(24, colors.onDark) },
  stubRow: { flexDirection: 'row', alignItems: 'stretch' },
  date: { width: 76, alignItems: 'center', justifyContent: 'center', paddingVertical: 12, backgroundColor: colors.lime },
  dateWeek: { ...kicker(colors.limeInk) },
  dateDay: { ...heading(34, colors.brand) },
  dateMonth: { ...kicker(colors.limeInk) },
  dateTbd: { ...heading(30, colors.brand) },
  weeklyText: { color: colors.limeInk },
  perforation: { width: 14, alignItems: 'center', justifyContent: 'space-between' },
  notch: { width: 14, height: 7, backgroundColor: colors.bg },
  notchTop: { borderBottomLeftRadius: 7, borderBottomRightRadius: 7 },
  notchBottom: { borderTopLeftRadius: 7, borderTopRightRadius: 7 },
  dash: { flex: 1, width: 0, borderLeftWidth: 1, borderColor: colors.field, borderStyle: 'dashed', marginVertical: 4 },
  details: { flex: 1, paddingVertical: 12, paddingRight: 14, gap: 6 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  meta: { ...text(13, '600', colors.text), flexShrink: 1 },
  bar: { height: 5, borderRadius: 3, backgroundColor: colors.bgSunken, overflow: 'hidden', marginTop: 4 },
  barFill: { height: 5, borderRadius: 3 },
  status: { ...text(12, '700', colors.muted) },
  statusMine: { color: colors.brand },
  statusFull: { color: colors.coral },
  statusLow: { color: colors.coral },
});
