import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { courtToday, dayLabel, hourLabel, hoursLabel, nextDays, type SaveCourtInput } from '../../src/domain/courts';
import { formatPrice } from '../../src/domain/meetups';
import { PRICING_OPTIONS, type PricingType } from '../../src/domain/pricing';
import { SPORT_LABEL } from '../../src/domain/sports';
import { SPORTS, type City, type Sport } from '../../src/domain/types';
import { useApp } from '../../src/state/AppContext';
import { useQuery } from '../../src/state/useQuery';
import { Button, CitySwitch, EmptyState, ErrorState, Field, LoadingState, Screen, Select } from '../../src/ui/components';
import { colors, text, heading } from '../../src/ui/theme';
import { paidOnly } from '../../src/ui/paidOnly';

const HOURS = Array.from({ length: 25 }, (_, hour) => ({ value: String(hour), label: hour === 24 ? '12:00 AM (midnight)' : hourLabel(hour) }));

interface Draft {
  id?: string;
  name: string;
  city: City;
  sports: string[];
  address: string;
  blurb: string;
  price: string;
  pricingType: PricingType;
  openHour: string;
  closeHour: string;
}

function blank(city: City): Draft {
  return { name: '', city, sports: [], address: '', blurb: '', price: '', pricingType: 'per_hour', openHour: '6', closeHour: '22' };
}

function OwnerDashboard() {
  const { api, user, epoch, mode, city } = useApp();
  const venues = useQuery(() => api.listVenues(), [epoch, user?.id]);
  const bookings = useQuery(
    () => (user?.accountType === 'court_owner' ? api.listOwnerBookings() : Promise.resolve([])),
    [epoch, user?.id, user?.accountType],
  );
  const days = useMemo(() => nextDays(new Date(), 14), []);
  const today = courtToday(new Date());
  const mine = useMemo(() => (venues.data ?? []).filter((venue) => venue.ownerId === user?.id), [venues.data, user?.id]);
  const [venueId, setVenueId] = useState<string | null>(null);
  const [day, setDay] = useState(days[0]?.value ?? today);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const venue = mine.find((item) => item.id === venueId) ?? mine[0] ?? null;
  const slots = useQuery(() => (venue ? api.venueSlots(venue.id, day) : Promise.resolve([])), [epoch, venue?.id, day]);

  useEffect(() => {
    if (!venueId && mine[0]) setVenueId(mine[0].id);
  }, [mine, venueId]);

  if (!user) return null;
  if (user.accountType !== 'court_owner') {
    return (
      <Screen>
        <View style={styles.content}>
          <EmptyState
            title="This is for court owners"
            body="Court tools live on a separate court owner account. Sign out and choose Court owner when you create an account to list a court and manage its bookings."
          />
        </View>
      </Screen>
    );
  }

  const upcoming = (bookings.data ?? []).filter((row) => row.status === 'confirmed' && row.day >= today);
  const forVenue = upcoming.filter((row) => row.venueId === venue?.id);
  const whoAt = (hour: number) => forVenue.find((row) => row.day === day && hour >= row.hour && hour < row.hour + row.hours)?.userName ?? null;

  async function run(work: () => Promise<unknown>, done: string) {
    setBusy(true);
    setMessage(null);
    setError(null);
    try {
      await work();
      venues.reload();
      bookings.reload();
      slots.reload();
      setMessage(done);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'That did not save. Try again.');
    } finally {
      setBusy(false);
    }
  }

  function edit() {
    if (!venue) return;
    setError(null);
    setMessage(null);
    setDraft({
      id: venue.id,
      name: venue.name,
      city: venue.city,
      sports: [...venue.sports],
      address: venue.address,
      blurb: venue.blurb,
      price: String(venue.pricePerHour),
      pricingType: venue.pricingType,
      openHour: String(venue.openHour),
      closeHour: String(venue.closeHour),
    });
  }

  async function save() {
    if (!draft) return;
    const input: SaveCourtInput = {
      id: draft.id,
      name: draft.name,
      city: draft.city,
      sports: draft.sports,
      address: draft.address,
      blurb: draft.blurb,
      pricePerHour: Number(draft.price) || 0,
      pricingType: draft.pricingType,
      openHour: Number(draft.openHour),
      closeHour: Number(draft.closeHour),
    };
    await run(async () => {
      const saved = await api.saveVenue(input);
      setVenueId(saved.id);
      setDraft(null);
    }, draft.id ? 'Court details saved.' : 'Court listed. Players can book it now.');
  }

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>Court dashboard</Text>
        <Text style={styles.lead}>
          {mode === 'demo'
            ? 'Demo owner account. Bookings and payments here are simulated and stay on this device.'
            : 'Manage your listings, see who booked, and close hours you cannot open.'}
        </Text>

        <View style={styles.stats}>
          <Stat label="Courts" value={String(mine.length)} />
          <Stat label="Upcoming bookings" value={String(upcoming.length)} />
          <Stat label="Today" value={String(upcoming.filter((row) => row.day === today).length)} />
        </View>

        {venues.loading && !venues.data ? <LoadingState label="Loading your courts" /> : null}
        {venues.error ? <ErrorState message={venues.error} onRetry={venues.reload} /> : null}
        {message ? <Text accessibilityRole="text" style={styles.message}>{message}</Text> : null}
        {error && !draft ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}

        {draft ? (
          <View style={styles.card}>
            <Text style={styles.section}>{draft.id ? 'Edit court' : 'Add a court'}</Text>
            <Field label="Court name" value={draft.name} onChangeText={(name) => setDraft({ ...draft, name })} />
            <Text style={styles.label}>City</Text>
            <CitySwitch city={draft.city} onChange={(next) => setDraft({ ...draft, city: next })} />
            <Text style={styles.label}>Sports played here</Text>
            <View style={styles.chips}>
              {SPORTS.map((item) => {
                const on = draft.sports.includes(item);
                return (
                  <Pressable
                    key={item}
                    accessibilityRole="checkbox"
                    accessibilityLabel={SPORT_LABEL[item]}
                    accessibilityState={{ checked: on }}
                    onPress={() => setDraft({ ...draft, sports: on ? draft.sports.filter((sport) => sport !== item) : [...draft.sports, item] })}
                    style={[styles.chip, on && styles.chipOn]}
                  >
                    <Text style={styles.chipText}>{SPORT_LABEL[item]}</Text>
                  </Pressable>
                );
              })}
            </View>
            <Field label="Address" value={draft.address} onChangeText={(address) => setDraft({ ...draft, address })} />
            <Select label="Opens" value={draft.openHour} options={HOURS.slice(0, 24)} onValue={(openHour) => setDraft({ ...draft, openHour })} />
            <Select label="Closes" value={draft.closeHour} options={HOURS.slice(1)} onValue={(closeHour) => setDraft({ ...draft, closeHour })} />
            <Select
              label="Pricing"
              value={draft.pricingType}
              options={PRICING_OPTIONS.map((option) => ({ value: option.value, label: option.label }))}
              onValue={(next) => setDraft({ ...draft, pricingType: next as PricingType })}
            />
            {draft.pricingType === 'free' ? null : (
              <Field label="Price in PHP" keyboardType="number-pad" value={draft.price} onChangeText={(price) => setDraft({ ...draft, price })} />
            )}
            <Field label="Short description" value={draft.blurb} onChangeText={(blurb) => setDraft({ ...draft, blurb })} multiline style={styles.area} />
            {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
            <Button label={busy ? 'Saving…' : draft.id ? 'Save court' : 'List court'} disabled={busy} onPress={() => void save()} />
            <Button label="Cancel" tone="ghost" disabled={busy} onPress={() => { setDraft(null); setError(null); }} />
          </View>
        ) : (
          <>
            {!venues.loading && mine.length === 0 ? (
              <EmptyState title="No courts listed yet" body="Add your first court with its hours and price. Players can book it as soon as it is listed." />
            ) : null}
            {mine.length > 1 ? (
              <Select
                label="Court"
                value={venue?.id ?? ''}
                options={mine.map((item) => ({ value: item.id, label: item.name.replace('[DEMO] ', '') }))}
                onValue={setVenueId}
              />
            ) : null}
            {venue ? (
              <View style={styles.card}>
                <Text style={styles.section}>{venue.name.replace('[DEMO] ', '')}</Text>
                <Text style={styles.meta}>
                  Open {hoursLabel(venue.openHour, venue.closeHour)} · {venue.pricingType === 'free' ? 'Free' : `${formatPrice(venue.pricePerHour)} ${venue.pricingType === 'per_hour' ? 'per hour' : 'per person'}`}
                </Text>
                {venue.address ? <Text style={styles.meta}>{venue.address}</Text> : null}
                <View style={styles.row}>
                  <Button label="Edit details" tone="soft" onPress={edit} />
                  <Button label="Change photo" tone="ghost" onPress={() => router.push(`/(main)/media?kind=venue&id=${venue.id}`)} />
                </View>
              </View>
            ) : null}
            <Button
              label="Add a court"
              tone={mine.length === 0 ? 'lime' : 'ghost'}
              onPress={() => {
                setError(null);
                setMessage(null);
                setDraft(blank(city));
              }}
            />

            {venue ? (
              <>
                <Text style={styles.section}>Availability</Text>
                <Text style={styles.meta}>Tap an open hour to close it. Tap a closed hour to open it again. Booked hours show the player.</Text>
                <Select label="Day" value={day} options={days} onValue={setDay} />
                {slots.loading && !slots.data ? <LoadingState label="Loading hours" /> : null}
                {slots.error ? <ErrorState message={slots.error} onRetry={slots.reload} /> : null}
                <View style={styles.grid}>
                  {(slots.data ?? []).map((slot) => {
                    const who = slot.state === 'booked' ? whoAt(slot.hour) : null;
                    const note = slot.state === 'booked' ? who ?? 'Booked' : slot.state === 'closed' ? 'Closed' : slot.state === 'past' ? 'Passed' : 'Open';
                    const can = slot.state === 'open' || slot.state === 'closed';
                    return (
                      <Pressable
                        key={slot.hour}
                        accessibilityRole="button"
                        accessibilityLabel={`${slot.label}, ${note}${can ? (slot.state === 'open' ? ', tap to close' : ', tap to open') : ''}`}
                        disabled={!can || busy}
                        onPress={() =>
                          void run(
                            () => api.setSlotClosed(venue.id, day, slot.hour, slot.state === 'open'),
                            slot.state === 'open' ? `${slot.label} closed.` : `${slot.label} is open again.`,
                          )
                        }
                        style={[
                          styles.slot,
                          slot.state === 'booked' && styles.slotBooked,
                          slot.state === 'closed' && styles.slotClosed,
                          slot.state === 'past' && styles.slotPast,
                        ]}
                      >
                        <Text style={[styles.slotTime, slot.state === 'closed' && styles.slotTextClosed, slot.state === 'past' && styles.slotTextPast]}>{slot.label}</Text>
                        <Text style={[styles.slotNote, slot.state === 'closed' && styles.slotTextClosed, slot.state === 'past' && styles.slotTextPast]} numberOfLines={1}>
                          {note}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                <Text style={styles.section}>Bookings</Text>
                {bookings.loading && !bookings.data ? <LoadingState label="Loading bookings" /> : null}
                {bookings.error ? <ErrorState message={bookings.error} onRetry={bookings.reload} /> : null}
                {!bookings.loading && forVenue.length === 0 ? <Text style={styles.meta}>No upcoming bookings for this court.</Text> : null}
                {forVenue.map((row) => (
                  <View key={row.id} style={styles.booking}>
                    <View style={styles.flex}>
                      <Text style={styles.name}>{row.userName}</Text>
                      <Text style={styles.meta}>
                        {dayLabel(row.day, today)} · {hourLabel(row.hour)} – {hourLabel(row.hour + row.hours)}
                      </Text>
                      <Text style={styles.meta}>{formatPrice(row.totalPhp)}{mode === 'demo' ? ' · simulated payment' : ''}</Text>
                    </View>
                    <Button
                      label="Cancel"
                      tone="danger"
                      disabled={busy}
                      accessibilityLabel={`Cancel ${row.userName}'s booking`}
                      onPress={() => void run(() => api.cancelBooking(row.id), `${row.userName}'s booking was cancelled and they were notified.`)}
                    />
                  </View>
                ))}
              </>
            ) : null}
          </>
        )}
      </ScrollView>
    </Screen>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 12, paddingBottom: 48 },
  title: { ...heading(32) },
  lead: { ...text(14, '500', colors.muted), lineHeight: 20 },
  stats: { flexDirection: 'row', gap: 8 },
  stat: { flex: 1, backgroundColor: colors.bgSunken, borderRadius: 16, padding: 12, gap: 2 },
  statValue: { ...heading(28) },
  statLabel: { ...text(12, '600', colors.muted) },
  card: { backgroundColor: colors.bgRaised, borderRadius: 20, borderWidth: 1, borderColor: colors.line, padding: 14, gap: 8 },
  section: { ...text(18, '700'), marginTop: 4 },
  label: { ...text(13, '600', colors.muted) },
  meta: { ...text(13, '500', colors.muted), lineHeight: 18 },
  row: { flexDirection: 'row', gap: 8, flexWrap: 'wrap', marginTop: 4 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderRadius: 999, borderWidth: 1, borderColor: colors.line, paddingHorizontal: 12, paddingVertical: 8 },
  chipOn: { backgroundColor: colors.lime, borderColor: colors.lime },
  chipText: { ...text(13, '600') },
  area: { minHeight: 80, textAlignVertical: 'top' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  slot: { width: '31%', minHeight: 56, borderRadius: 14, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.bgRaised, alignItems: 'center', justifyContent: 'center', paddingVertical: 8, paddingHorizontal: 4 },
  slotBooked: { backgroundColor: colors.lime, borderColor: colors.lime },
  slotClosed: { backgroundColor: colors.off, borderColor: colors.offLine },
  slotPast: { backgroundColor: colors.off, borderColor: colors.offLine },
  slotTime: { ...text(14, '700') },
  slotNote: { ...text(12, '600', colors.link) },
  slotTextClosed: { color: colors.offText },
  slotTextPast: { color: colors.offText },
  booking: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.bgSunken, borderRadius: 16, padding: 12 },
  flex: { flex: 1, gap: 2 },
  name: { ...text(15, '700') },
  message: { ...text(14, '600', colors.link) },
  error: { ...text(14, '600', colors.danger) },
});

export default paidOnly(OwnerDashboard);
