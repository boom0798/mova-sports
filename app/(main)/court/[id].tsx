import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { hourLabel, hoursLabel, nextDays } from '../../../src/domain/courts';
import { priceLabel } from '../../../src/domain/pricing';
import { CITY_LABEL, SPORT_LABEL } from '../../../src/domain/sports';
import type { Sport } from '../../../src/domain/types';
import { useApp } from '../../../src/state/AppContext';
import { useAuthGate } from '../../../src/state/AuthGate';
import { useQuery } from '../../../src/state/useQuery';
import { Button, EmptyState, ErrorState, Icon, LoadingState, Screen, Select } from '../../../src/ui/components';
import { PressScale } from '../../../src/ui/motion';
import { RemoteImage } from '../../../src/ui/meetups';
import { colors, text, heading, glow, kicker } from '../../../src/ui/theme';
import { paidOnly } from '../../../src/ui/paidOnly';

function CourtScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { api, user, epoch } = useApp();
  const { requireAuth } = useAuthGate();
  const days = useMemo(() => nextDays(new Date(), 7), []);
  const [day, setDay] = useState(days[0]?.value ?? '');
  const [hour, setHour] = useState<number | null>(null);
  const [qty, setQty] = useState('1');
  const venues = useQuery(() => api.listVenues(), [epoch, user?.id]);
  const slots = useQuery(() => api.venueSlots(id, day), [epoch, id, day]);
  const venue = (venues.data ?? []).find((item) => item.id === id);

  if (venues.loading && !venues.data) {
    return (
      <Screen>
        <View style={styles.content}>
          <LoadingState label="Loading court" />
        </View>
      </Screen>
    );
  }
  if (!venue) {
    return (
      <Screen>
        <View style={styles.content}>
          {venues.error ? <ErrorState message={venues.error} onRetry={venues.reload} /> : <EmptyState title="Court not found" body="This listing may have been removed." />}
        </View>
      </Screen>
    );
  }

  const hourly = venue.pricingType === 'per_hour';
  const count = Number(qty) || 1;
  const length = hourly ? count : 1;
  const all = slots.data ?? [];
  const fits = (start: number) => Array.from({ length }, (_, step) => all.find((slot) => slot.hour === start + step)).every((slot) => slot?.state === 'open');
  const openCount = all.filter((slot) => slot.state === 'open').length;
  const chosenOk = hour !== null && fits(hour);

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.hero}>
          <RemoteImage url={venue.coverUrl} style={StyleSheet.absoluteFillObject} label={`${venue.name} photo`} />
          <LinearGradient colors={['rgba(244,245,241,0)', 'rgba(244,245,241,0.6)', colors.bg]} locations={[0, 0.55, 1]} style={StyleSheet.absoluteFillObject} />
          <Text style={styles.heroKicker}>Book a court</Text>
          <Text style={styles.title}>{venue.name.replace('[DEMO] ', '')}</Text>
        </View>
        <Text style={styles.meta}>
          {CITY_LABEL[venue.city]} · {venue.sports.map((item) => SPORT_LABEL[item as Sport] ?? item).join(' · ')}
        </Text>
        <Text style={styles.meta}>Open {hoursLabel(venue.openHour, venue.closeHour)} · {priceLabel(venue.pricePerHour, venue.pricingType)}</Text>
        {venue.address ? <Text style={styles.meta}>{venue.address}</Text> : null}
        {venue.blurb ? <Text style={styles.blurb}>{venue.blurb}</Text> : null}

        <Text style={styles.section}>Day</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.days}>
          {days.map((option) => {
            const on = option.value === day;
            return (
              <PressScale
                key={option.value}
                accessibilityRole="button"
                accessibilityLabel={option.label}
                accessibilityState={{ selected: on }}
                haptic="select"
                onPress={() => {
                  setDay(option.value);
                  setHour(null);
                }}
                style={[styles.day, on && styles.dayOn]}
              >
                <Text style={[styles.dayText, on && styles.dayTextOn]}>{option.label}</Text>
              </PressScale>
            );
          })}
        </ScrollView>
        <Select
          label={hourly ? 'How many hours' : 'How many people'}
          value={qty}
          options={['1', '2', '3', '4', '5', '6'].slice(0, hourly ? 4 : 6).map((item) => ({ value: item, label: item }))}
          onValue={(next) => {
            setQty(next);
            setHour(null);
          }}
        />

        <Text style={styles.section}>Start time</Text>
        {slots.loading && !slots.data ? <LoadingState label="Loading open hours" /> : null}
        {slots.error ? <ErrorState message={slots.error} onRetry={slots.reload} /> : null}
        {slots.data && openCount === 0 ? <Text style={styles.meta}>No open hours left on this day. Try another day.</Text> : null}
        <View style={styles.grid}>
          {all.map((slot) => {
            const ok = fits(slot.hour);
            const on = hour === slot.hour;
            const note = slot.state === 'booked' ? 'Booked' : slot.state === 'closed' ? 'Closed' : slot.state === 'past' ? 'Passed' : ok ? 'Open' : 'Too short';
            return (
              <PressScale
                key={slot.hour}
                haptic="select"
                accessibilityRole="button"
                accessibilityLabel={`${slot.label}, ${note}`}
                accessibilityState={{ selected: on, disabled: !ok }}
                disabled={!ok}
                onPress={() => setHour(slot.hour)}
                style={[styles.slot, !ok && styles.slotOff, on && styles.slotOn]}
              >
                <Text style={[styles.slotTime, !ok && styles.slotTextOff, on && styles.slotTextOn]}>{slot.label}</Text>
                <Text style={[styles.slotNote, !ok && styles.slotTextOff, on && styles.slotTextOn]}>{note}</Text>
              </PressScale>
            );
          })}
        </View>

        <View style={styles.summary}>
          <View style={styles.summaryRow}>
            <Icon name={chosenOk ? 'checkmark-circle' : 'time-outline'} size={20} color={chosenOk ? colors.brand : colors.muted} />
            <Text style={styles.summaryText}>
            {chosenOk && hour !== null
              ? `${days.find((item) => item.value === day)?.label ?? day} · ${hourLabel(hour)} – ${hourLabel(hour + length)}`
              : 'Pick an open start time to continue.'}
            </Text>
          </View>
          <Button
            label="Continue to payment"
            disabled={!chosenOk}
            onPress={() =>
              requireAuth(() => router.push(`/(main)/checkout?kind=venue&ref=${venue.id}&qty=${count}&day=${day}&hour=${hour}`))
            }
          />
        </View>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 10, paddingBottom: 48 },
  hero: { height: 260, marginHorizontal: -16, marginTop: -16, paddingHorizontal: 16, paddingBottom: 6, justifyContent: 'flex-end', gap: 4, backgroundColor: colors.photoBg, overflow: 'hidden' },
  heroKicker: { ...kicker(colors.brand) },
  title: { ...heading(38) },
  days: { gap: 8, paddingVertical: 4 },
  day: { borderRadius: 16, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.bgRaised, paddingHorizontal: 14, paddingVertical: 12 },
  dayOn: { backgroundColor: colors.primary, borderColor: colors.primary, ...glow },
  dayText: { ...text(14, '700') },
  dayTextOn: { color: colors.primaryInk },
  meta: { ...text(14, '500', colors.muted), lineHeight: 20 },
  blurb: { ...text(14), lineHeight: 20 },
  section: { ...heading(22), marginTop: 8 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  slot: { width: '31%', minHeight: 60, borderRadius: 16, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.bgRaised, alignItems: 'center', justifyContent: 'center', paddingVertical: 8 },
  slotOff: { backgroundColor: colors.off, borderColor: colors.offLine },
  slotOn: { backgroundColor: colors.primary, borderColor: colors.primary, ...glow },
  slotTime: { ...text(14, '700') },
  slotNote: { ...text(12, '600', colors.link) },
  slotTextOff: { color: colors.offText },
  slotTextOn: { color: colors.primaryInk },
  summary: { backgroundColor: colors.lime, borderRadius: 22, padding: 16, gap: 12, marginTop: 8 },
  summaryRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  summaryText: { ...text(15, '700'), flex: 1 },
});

export default paidOnly(CourtScreen);
