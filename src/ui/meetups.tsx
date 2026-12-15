import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { distanceKm, formatDistance, formatPrice, spotsLeft } from '../domain/meetups';
import { SPORT_LABEL } from '../domain/sports';
import { TBD_SHORT, whenLabel } from '../domain/series';
import type { EventItem, GalleryItem, Profile } from '../domain/types';
import { resolveImage } from './images';
import { colors, text } from './theme';

export function RemoteImage({
  url,
  style,
  label,
  resizeMode = 'cover',
}: {
  url: string | null;
  style: object;
  label: string;
  resizeMode?: 'cover' | 'contain';
}) {
  const source = resolveImage(url);
  if (!source) {
    return <View style={[style as object, styles.fallback]} accessibilityLabel={label} />;
  }
  return <Image source={source} style={style} resizeMode={resizeMode} accessibilityLabel={label} />;
}

export function MeetupCard({
  event,
  viewer,
  onPress,
  onSave,
}: {
  event: EventItem;
  viewer: Profile | null;
  onPress: () => void;
  onSave?: () => void;
}) {
  const from = viewer?.homeLat != null && viewer.homeLng != null ? { lat: viewer.homeLat, lng: viewer.homeLng } : null;
  const to = event.lat != null && event.lng != null ? { lat: event.lat, lng: event.lng } : null;
  const away = formatDistance(distanceKm(from, to));
  const open = spotsLeft(event.capacity, event.goingCount);
  const when = new Date(event.startsAt);
  const time = event.dateTbd ? TBD_SHORT : new Intl.DateTimeFormat('en-PH', { hour: 'numeric', minute: '2-digit', timeZone: event.timezone }).format(when);
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={event.title} onPress={onPress} style={styles.card}>
      <View>
        <RemoteImage url={event.coverUrl} style={styles.photo} label={`${event.title} cover, sample photo`} />
        <View style={styles.timeBadge}>
          <Text style={styles.timeText}>{time}</Text>
        </View>
        <View style={styles.sportBadge}>
          <Text style={styles.sportText}>{SPORT_LABEL[event.sport]}</Text>
        </View>
      </View>
      <Text style={styles.title} numberOfLines={2}>{event.title}</Text>
      <Text style={styles.meta}>by {event.host.displayName}</Text>
      <Text style={styles.meta}>
        {event.locationName}
        {away ? ` · ${away}` : ''}
      </Text>
      <Text style={styles.meta}>
        {event.goingCount} going · {whenLabel(event)}
      </Text>
      <View style={styles.row}>
        <Text style={styles.link}>View meetup</Text>
        <Pressable accessibilityRole="button" accessibilityLabel={event.saved ? 'Remove bookmark' : 'Save meetup'} onPress={onSave}>
          <Text style={styles.link}>{event.saved ? 'Saved' : 'Save'}</Text>
        </Pressable>
      </View>
      <Text style={open === 0 && event.myStatus !== 'going' ? styles.full : styles.open}>
        {event.myStatus === 'going' ? (open === 0 ? "You're going · Session full" : "You're going") : event.myStatus === 'waitlist' ? "You're on the waitlist" : open === 0 ? 'Session full · Join waitlist' : `${open} spots left`}
      </Text>
    </Pressable>
  );
}

export function DiscoverCard({ event, viewer, onJoin, onPress }: { event: EventItem; viewer: Profile | null; onJoin: () => void; onPress: () => void }) {
  const from = viewer?.homeLat != null && viewer.homeLng != null ? { lat: viewer.homeLat, lng: viewer.homeLng } : null;
  const to = event.lat != null && event.lng != null ? { lat: event.lat, lng: event.lng } : null;
  const away = formatDistance(distanceKm(from, to));
  const open = spotsLeft(event.capacity, event.goingCount);
  const end = event.durationMinutes && !event.dateTbd ? new Date(new Date(event.startsAt).getTime() + event.durationMinutes * 60000) : null;
  const startLabel = event.dateTbd ? whenLabel(event) : new Intl.DateTimeFormat('en-PH', { hour: 'numeric', minute: '2-digit', timeZone: event.timezone }).format(new Date(event.startsAt));
  const endLabel = end ? new Intl.DateTimeFormat('en-PH', { hour: 'numeric', minute: '2-digit', timeZone: event.timezone }).format(end) : null;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={event.title} onPress={onPress} style={styles.discover}>
      <RemoteImage url={event.coverUrl} style={styles.wide} label={`${event.title} photo`} />
      <View style={styles.pad}>
        <View style={styles.row}>
          <Text style={styles.title}>{event.title}</Text>
          {event.myStatus === 'going' ? <Text style={styles.confirmed}>CONFIRMED</Text> : null}
        </View>
        <Text style={styles.meta}>by {event.host.displayName}</Text>
        <Text style={styles.meta}>
          {event.locationName}
          {away ? ` · ${away}` : ' · distance after you save a home pin'}
        </Text>
        <View style={styles.row}>
          <Text style={styles.level}>{event.skillLevel === 'all' ? 'All levels' : event.skillLevel}</Text>
          <Text style={open === 0 ? styles.full : styles.spots}>{open === 0 ? 'Full' : `${open} spots left`}</Text>
        </View>
        <View style={styles.row}>
          <Text style={styles.meta}>
            {startLabel}
            {endLabel ? ` to ${endLabel}` : ''} · {event.format}
          </Text>
          <Text style={styles.price}>{formatPrice(event.pricePhp)}</Text>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel={event.myStatus === 'going' ? 'You are going' : 'Join game'} onPress={onJoin} style={styles.join}>
          <Text style={styles.joinText}>{event.myStatus === 'going' ? 'You are going' : event.myStatus === 'waitlist' ? 'On the waitlist' : open === 0 ? 'Join waitlist' : 'Join game'}</Text>
        </Pressable>
      </View>
    </Pressable>
  );
}

export function GalleryGrid({ items, onPress }: { items: GalleryItem[]; onPress?: (item: GalleryItem) => void }) {
  return (
    <View style={styles.grid}>
      {items.map((item) => (
        <Pressable key={item.id} accessibilityRole="button" accessibilityLabel={item.caption} onPress={() => onPress?.(item)} style={styles.tile}>
          <RemoteImage url={item.url} style={styles.tilePhoto} label={item.caption} />
          <Text style={styles.tileTag}>{item.category}</Text>
        </Pressable>
      ))}
    </View>
  );
}

export function DateStrip({
  chips,
  selected,
  onSelect,
}: {
  chips: { key: string; label: string }[];
  selected: string | null;
  onSelect: (key: string | null) => void;
}) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.dates}>
      <Pressable accessibilityRole="button" accessibilityState={{ selected: selected === null }} onPress={() => onSelect(null)} style={[styles.date, selected === null && styles.dateOn]}>
        <Text style={[styles.dateText, selected === null && styles.dateTextOn]}>Any day</Text>
      </Pressable>
      {chips.map((chip) => {
        const on = chip.key === selected;
        return (
          <Pressable key={chip.key} accessibilityRole="button" accessibilityLabel={chip.label} accessibilityState={{ selected: on }} onPress={() => onSelect(chip.key)} style={[styles.date, on && styles.dateOn]}>
            <Text style={[styles.dateText, on && styles.dateTextOn]}>{chip.label}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  card: { width: 230, backgroundColor: colors.bgRaised, borderRadius: 22, borderWidth: 1, borderColor: colors.line, padding: 10, gap: 4 },
  photo: { width: '100%', height: 130, borderRadius: 16, backgroundColor: colors.bgSunken },
  timeBadge: { position: 'absolute', left: 8, bottom: 8, backgroundColor: colors.lime, borderRadius: 10, paddingHorizontal: 8, paddingVertical: 4 },
  timeText: { ...text(16, '800', colors.limeInk) },
  sportBadge: { position: 'absolute', right: 8, top: 8, backgroundColor: colors.scrim, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3 },
  sportText: { ...text(12, '700', colors.onDark) },
  title: { ...text(15, '700'), flex: 1 },
  meta: { ...text(12, '500', colors.muted) },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  link: { ...text(13, '700', colors.link) },
  open: { ...text(12, '700', colors.danger) },
  full: { ...text(12, '700', colors.danger) },
  spots: { ...text(12, '700', colors.danger) },
  discover: { backgroundColor: colors.bgRaised, borderRadius: 24, borderWidth: 1, borderColor: colors.line, overflow: 'hidden' },
  wide: { width: '100%', height: 170, backgroundColor: colors.bgSunken },
  pad: { padding: 14, gap: 6 },
  confirmed: { ...text(12, '800', colors.link) },
  level: { ...text(12, '700'), backgroundColor: colors.lime, borderRadius: 999, overflow: 'hidden', paddingHorizontal: 8, paddingVertical: 3 },
  price: { ...text(16, '800') },
  join: { alignItems: 'center', paddingVertical: 8 },
  joinText: { ...text(16, '800', colors.link) },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tile: { width: '48%', borderRadius: 16, overflow: 'hidden', backgroundColor: colors.bgRaised },
  tilePhoto: { width: '100%', height: 110 },
  tileTag: { ...text(12, '700'), padding: 8 },
  dates: { gap: 8, paddingVertical: 4 },
  date: { borderRadius: 999, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.bgRaised, paddingHorizontal: 12, paddingVertical: 8 },
  dateOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  dateText: { ...text(13, '700', colors.muted) },
  dateTextOn: { color: colors.primaryInk },
  fallback: { backgroundColor: colors.bgSunken },
});
