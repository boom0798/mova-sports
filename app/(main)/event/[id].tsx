import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Linking, ScrollView, StyleSheet, Text, View } from 'react-native';
import { CITY_LABEL, SPORT_LABEL } from '../../../src/domain/sports';
import { nextDays } from '../../../src/domain/courts';
import { EXTEND_WEEKS, MAX_SERIES_WEEKS, SESSION_TIMES, TBD_LONG, TBD_SHORT, seriesLabel, targetWeekLabel, targetWeekStart, ticketDate, whenLabel } from '../../../src/domain/series';
import { parseWallInput } from '../../../src/domain/time';
import type { EventItem } from '../../../src/domain/types';
import { useApp } from '../../../src/state/AppContext';
import { useAuthGate } from '../../../src/state/AuthGate';
import { useQuery } from '../../../src/state/useQuery';
import { spotsLeft } from '../../../src/domain/meetups';
import { priceLabel } from '../../../src/domain/pricing';
import { LinearGradient } from 'expo-linear-gradient';
import { dateParts, isLive, seatStatus } from '../../../src/domain/ticket';
import { Avatar, Button, EmptyState, ErrorState, Icon, LoadingState, Pill, Screen, Select } from '../../../src/ui/components';
import { PressScale } from '../../../src/ui/motion';
import { RemoteImage } from '../../../src/ui/meetups';
import { AttendanceQr } from '../../../src/ui/qr';
import { colors, text, heading, kicker, lift } from '../../../src/ui/theme';

export default function EventScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { api, user, epoch } = useApp();
  const { requireAuth } = useAuthGate();
  const event = useQuery(() => api.getEvent(id), [id, epoch]);
  const roster = useQuery(() => api.listRsvps(id), [id, epoch]);
  const seriesId = event.data?.seriesId ?? null;
  const series = useQuery(() => (seriesId ? api.listSeries(seriesId) : Promise.resolve([] as EventItem[])), [seriesId, epoch]);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [dating, setDating] = useState(false);
  const item = event.data;
  const canManage = Boolean(item && user && (item.hostId === user.id || user.isSteward));
  const isHost = Boolean(item && user && item.hostId === user.id);

  function act(run: () => Promise<unknown>, done?: string) {
    setBusy(true);
    setMessage(null);
    void run()
      .then(() => {
        event.reload();
        roster.reload();
        series.reload();
        if (done) setMessage(done);
      })
      .catch((reason: unknown) => setMessage(reason instanceof Error ? reason.message : 'That did not work.'))
      .finally(() => setBusy(false));
  }

  const when = item ? ticketDate(item) : null;
  const seriesCount = item?.seriesCount ?? series.data?.length ?? 0;
  const roomToAdd = Math.min(EXTEND_WEEKS, MAX_SERIES_WEEKS - seriesCount);
  const seats = item ? seatStatus(item) : { filled: 0, label: '', tone: 'open' as const };
  const mapUrl = item?.lat != null && item.lng != null ? `https://www.openstreetmap.org/?mlat=${item.lat}&mlon=${item.lng}#map=16/${item.lat}/${item.lng}` : null;

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        {event.loading && !item ? <LoadingState label="Loading session" /> : null}
        {event.error ? <ErrorState message={event.error} onRetry={event.reload} /> : null}
        {!event.loading && !item ? <EmptyState title="Session not found" body="It may have been removed." /> : null}
        {item ? (
          <>
            <View style={styles.hero}>
              <RemoteImage url={item.coverUrl} style={StyleSheet.absoluteFillObject} label={`${item.title} cover`} />
              <LinearGradient colors={['rgba(244,245,241,0)', 'rgba(244,245,241,0.6)', colors.bg]} locations={[0, 0.5, 1]} style={StyleSheet.absoluteFillObject} />
              <View style={styles.row}>
                {isLive(item) ? <Pill label="Live now" tone="live" /> : null}
                <Pill label={SPORT_LABEL[item.sport]} />
                {item.seriesId ? <Pill label="Weekly" /> : null}
                {item.dateTbd ? <Pill label={TBD_SHORT} tone="muted" /> : null}
                <Pill label={CITY_LABEL[item.city]} tone="muted" />
                {item.myStatus === 'going' ? <Pill label="You're going" /> : null}
                {item.myStatus === 'waitlist' ? <Pill label="Waitlist" tone="warn" /> : null}
              </View>
              <Text style={styles.title}>{item.title}</Text>
              <Text style={styles.host}>Hosted by {item.host.displayName}</Text>
            </View>
            <View style={styles.stats}>
              {item.dateTbd ? (
                <Stat icon="calendar-outline" label="When" value={TBD_SHORT} sub={targetWeekLabel(item.startsAt, item.timezone)} />
              ) : (
                <Stat icon="calendar-outline" label="When" value={`${when?.weekday} ${when?.day} ${when?.month}`} sub={when?.time} />
              )}
              <Stat icon="pricetag-outline" label="Price" value={priceLabel(item.pricePhp, item.pricingType)} />
              <Stat icon="people-outline" label="Spots" value={`${spotsLeft(item.capacity, item.goingCount)} left`} sub={`${item.goingCount}/${item.capacity} going`} />
            </View>
            <View style={styles.bar} accessibilityLabel={seats.label}>
              <View style={[styles.barFill, { width: `${Math.round(seats.filled * 100)}%` }, (seats.tone === 'low' || seats.tone === 'full') && { backgroundColor: colors.coral }]} />
            </View>
            <Text style={[styles.seats, seats.tone === 'full' && { color: colors.danger }, seats.tone === 'low' && { color: colors.coral }]}>
              {seats.label}
              {item.waitlistCount ? ` · ${item.waitlistCount} on the waitlist` : ''}
            </Text>
            {item.dateTbd ? (
              <View style={[styles.panel, styles.panelTbd]}>
                <View style={styles.panelHead}>
                  <Icon name="calendar-clear-outline" size={18} color={colors.orangeText} />
                  <Text style={styles.panelTitle}>{TBD_LONG}</Text>
                </View>
                <Text style={[styles.panelBody, styles.panelBodyTbd]}>
                  {isHost
                    ? `You are aiming for the ${targetWeekLabel(item.startsAt, item.timezone).replace('Week', 'week')}. People who join are showing interest. Set the date when you know it, and everyone who joined gets a notice.`
                    : `${item.host.displayName.split(' ')[0]} is aiming for the ${targetWeekLabel(item.startsAt, item.timezone).replace('Week', 'week')}. Join to show you are interested. You will get a notice when the date is set.`}
                </Text>
                {isHost && !dating ? <Button label="Set the date" icon="calendar-outline" onPress={() => setDating(true)} /> : null}
                {isHost && dating ? (
                  <SetDate
                    event={item}
                    busy={busy}
                    onCancel={() => setDating(false)}
                    onSave={(startsAt) =>
                      act(async () => {
                        await api.setEventDate(item.id, startsAt);
                        setDating(false);
                      }, 'Date set. Everyone who joined has been told.')
                    }
                    onError={setMessage}
                  />
                ) : null}
              </View>
            ) : null}
            {item.seriesId ? (
              <View style={styles.panel}>
                <View style={styles.panelHead}>
                  <Icon name="repeat" size={18} color={colors.brand} />
                  <Text style={styles.panelKicker}>Repeats weekly</Text>
                </View>
                <Text style={styles.panelTitle}>{seriesLabel(item.startsAt, item.timezone, item.seriesIndex ?? 1, seriesCount || 1)}</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.strip}>
                  {(series.data ?? []).map((week) => {
                    const parts = dateParts(week.startsAt, week.timezone);
                    const current = week.id === item.id;
                    const past = Date.parse(week.startsAt) + (week.durationMinutes ?? 90) * 60_000 < Date.now();
                    return (
                      <PressScale
                        key={week.id}
                        accessibilityRole="button"
                        accessibilityLabel={`Week ${week.seriesIndex}, ${parts.weekday} ${parts.day} ${parts.month}${current ? ', this session' : ''}`}
                        accessibilityState={{ selected: current }}
                        haptic="select"
                        onPress={() => (current ? undefined : router.replace(`/(main)/event/${week.id}`))}
                        style={[styles.chip, current && styles.chipOn, past && !current && styles.chipPast]}
                      >
                        <Text style={[styles.chipWeek, current && styles.chipInk]}>{parts.weekday}</Text>
                        <Text style={[styles.chipDay, current && styles.chipInk]}>{parts.day}</Text>
                        <Text style={[styles.chipWeek, current && styles.chipInk]}>{parts.month}</Text>
                        {week.myStatus === 'going' ? <View style={[styles.chipDot, current && styles.chipDotOn]} /> : null}
                      </PressScale>
                    );
                  })}
                </ScrollView>
                {isHost ? (
                  roomToAdd > 0 ? (
                    <Button
                      label={`Add ${roomToAdd} more ${roomToAdd === 1 ? 'week' : 'weeks'}`}
                      icon="add"
                      tone="soft"
                      disabled={busy}
                      onPress={() => act(() => api.extendSeries(item.seriesId!, roomToAdd), `Added ${roomToAdd} more ${roomToAdd === 1 ? 'week' : 'weeks'}.`)}
                    />
                  ) : (
                    <Text style={styles.meta}>This series has the most weeks it can hold ({MAX_SERIES_WEEKS}). Start a new one to keep going.</Text>
                  )
                ) : null}
              </View>
            ) : null}
            <Text style={styles.body}>{item.description}</Text>
            <View style={styles.place}>
              <View style={styles.placeIcon}>
                <Icon name="location" size={18} color={colors.brand} />
              </View>
              <View style={styles.flex}>
                <Text style={styles.placeName}>{item.locationName}</Text>
                <Text style={styles.meta}>
                  {item.address ? item.address : whenLabel(item)}
                </Text>
                {item.communityName ? <Text style={styles.meta}>Community: {item.communityName}</Text> : null}
              </View>
              {mapUrl ? (
                <PressScale accessibilityRole="button" accessibilityLabel="Open map" onPress={() => void Linking.openURL(mapUrl)} style={styles.mapButton}>
                  <Icon name="navigate" size={16} color={colors.primaryInk} />
                </PressScale>
              ) : null}
            </View>
            <View style={styles.row}>
              <Button
                label={item.saved ? 'Saved' : 'Save'}
                icon={item.saved ? 'bookmark' : 'bookmark-outline'}
                tone="ghost"
                onPress={() => requireAuth(() => void api.toggleSave(item.id).then(() => event.reload()))}
              />
              {canManage ? (
                <Button label="Edit cover" icon="image-outline" tone="ghost" onPress={() => router.push(`/(main)/media?kind=event&id=${item.id}`)} />
              ) : null}
            </View>
            <View style={styles.row}>
              {item.myStatus === 'going' || item.myStatus === 'waitlist' ? (
                <Button label="Cancel RSVP" tone="ghost" disabled={busy} onPress={() => requireAuth(() => act(() => api.cancelRsvp(item.id)))} />
              ) : (
                <Button
                  label={item.pricePhp ? 'Checkout' : item.goingCount >= item.capacity ? 'Join waitlist' : item.dateTbd ? 'Count me in' : 'RSVP'}
                  disabled={busy}
                  onPress={() =>
                    requireAuth(() => {
                      if (item.pricingType !== 'free' && item.pricePhp) router.push(`/(main)/checkout?kind=session&ref=${item.id}&qty=1`);
                      else act(() => api.rsvp(item.id));
                    })
                  }
                />
              )}
              {canManage && !item.dateTbd ? <Button label="Check in" tone="ghost" onPress={() => router.push(`/(main)/check-in/${item.id}`)} /> : null}
            </View>
            {item.myStatus === 'going' && item.myToken && !item.dateTbd ? (
              <View style={styles.qrBlock}>
                <Text style={styles.heading}>Your attendance code</Text>
                <Text style={styles.meta}>Show this to the host. It only works while you are marked going.</Text>
                <AttendanceQr value={item.myToken} />
              </View>
            ) : null}
            <Text style={styles.heading}>Going</Text>
            <View style={styles.roster}>
              {roster.data?.filter((person) => person.status === 'going').map((person) => (
                <View key={person.userId} style={styles.person}>
                  <Avatar name={person.displayName} color={colors.limeInk} size={28} />
                  <Text style={styles.name}>{person.displayName}</Text>
                  {person.checkedIn ? <Icon name="checkmark-circle" size={16} color={colors.brand} /> : null}
                </View>
              ))}
            </View>
            {roster.data?.some((person) => person.status === 'waitlist') ? <Text style={styles.heading}>Waitlist</Text> : null}
            {roster.data?.filter((person) => person.status === 'waitlist').map((person) => (
              <Text key={person.userId} style={styles.name}>
                {person.waitlistPosition}. {person.displayName}
              </Text>
            ))}
            {message ? <Text accessibilityRole="alert" style={styles.message}>{message}</Text> : null}
          </>
        ) : null}
      </ScrollView>
    </Screen>
  );
}

/** The host picks the real day and time for a session whose date was still to be decided. */
function SetDate({
  event,
  busy,
  onSave,
  onCancel,
  onError,
}: {
  event: EventItem;
  busy: boolean;
  onSave: (startsAt: string) => void;
  onCancel: () => void;
  onError: (message: string) => void;
}) {
  const days = useMemo(() => nextDays(new Date(), 70), []);
  const aimed = targetWeekStart(event.startsAt, event.timezone);
  const [day, setDay] = useState(days.some((option) => option.value === aimed) ? aimed : days[1]?.value ?? days[0]?.value ?? '');
  const [time, setTime] = useState('06:00');
  return (
    <View style={styles.setDate}>
      <Select label="Day" value={day} options={days} onValue={setDay} />
      <Select label="Time" value={time} options={SESSION_TIMES} onValue={setTime} />
      <View style={styles.row}>
        <Button
          label={busy ? 'Saving…' : 'Save the date'}
          disabled={busy}
          onPress={() => {
            try {
              onSave(parseWallInput(`${day} ${time}`, event.timezone).toISOString());
            } catch (reason) {
              onError(reason instanceof Error ? reason.message : 'Pick a day and a time.');
            }
          }}
        />
        <Button label="Not now" tone="ghost" disabled={busy} onPress={onCancel} />
      </View>
    </View>
  );
}

function Stat({ icon, label, value, sub }: { icon: 'calendar-outline' | 'pricetag-outline' | 'people-outline'; label: string; value: string; sub?: string }) {
  return (
    <View style={styles.stat}>
      <Icon name={icon} size={16} color={colors.brand} />
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={styles.statValue} numberOfLines={2}>{value}</Text>
      {sub ? <Text style={styles.meta}>{sub}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 12, paddingBottom: 48 },
  hero: { height: 320, marginHorizontal: -16, marginTop: -16, paddingHorizontal: 16, paddingBottom: 8, justifyContent: 'flex-end', gap: 8, backgroundColor: colors.photoBg, overflow: 'hidden' },
  title: { ...heading(40) },
  host: { ...text(14, '600', colors.muted) },
  flex: { flex: 1, gap: 2 },
  stats: { flexDirection: 'row', gap: 10 },
  stat: { flex: 1, backgroundColor: colors.bgRaised, borderRadius: 18, borderWidth: 1, borderColor: colors.line, padding: 12, gap: 4, ...lift },
  statLabel: { ...kicker() },
  statValue: { ...text(15, '800') },
  bar: { height: 6, borderRadius: 3, backgroundColor: colors.bgSunken, overflow: 'hidden' },
  barFill: { height: 6, borderRadius: 3, backgroundColor: colors.brand },
  seats: { ...text(13, '700', colors.brand) },
  place: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.bgRaised, borderRadius: 18, borderWidth: 1, borderColor: colors.line, padding: 12 },
  placeIcon: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.lime, alignItems: 'center', justifyContent: 'center' },
  placeName: { ...text(15, '700') },
  mapButton: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  roster: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  person: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.bgRaised, borderRadius: 999, borderWidth: 1, borderColor: colors.line, paddingVertical: 4, paddingLeft: 4, paddingRight: 12 },
  row: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  body: { ...text(15), lineHeight: 22 },
  meta: { ...text(13, '500', colors.muted), lineHeight: 18 },
  heading: { ...heading(24), marginTop: 12 },
  name: { ...text(14, '600') },
  qrBlock: { gap: 8 },
  panel: { backgroundColor: colors.lime, borderRadius: 18, padding: 14, gap: 10 },
  // A session still waiting on its date gets the soft orange, so it reads as open rather than settled.
  panelTbd: { backgroundColor: colors.orangeSoft, borderWidth: 1, borderColor: colors.orangeLine },
  panelBodyTbd: { color: colors.muted },
  panelHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  panelKicker: { ...kicker(colors.limeInk) },
  panelTitle: { ...text(16, '800', colors.text) },
  panelBody: { ...text(14, '400', colors.limeInk), lineHeight: 20 },
  strip: { gap: 8, paddingVertical: 2 },
  chip: { width: 58, alignItems: 'center', gap: 1, paddingVertical: 8, borderRadius: 14, borderWidth: 1, borderColor: colors.field, backgroundColor: colors.bgRaised },
  chipOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipPast: { backgroundColor: colors.off, borderColor: colors.offLine },
  chipWeek: { ...text(12, '700', colors.muted), letterSpacing: 0.6 },
  chipDay: { ...heading(24) },
  chipInk: { color: colors.primaryInk },
  chipDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.brand, marginTop: 2 },
  chipDotOn: { backgroundColor: colors.primaryInk },
  setDate: { gap: 0 },
  message: { ...text(14, '600', colors.link) },
});
