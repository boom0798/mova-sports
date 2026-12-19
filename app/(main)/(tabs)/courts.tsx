import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { dayLabel, courtToday, hourLabel, hoursLabel } from '../../../src/domain/courts';
import { priceLabel } from '../../../src/domain/pricing';
import { CITY_LABEL, SPORT_LABEL } from '../../../src/domain/sports';
import { SPORTS, type Sport } from '../../../src/domain/types';
import { useApp } from '../../../src/state/AppContext';
import { useQuery } from '../../../src/state/useQuery';
import { Button, CitySwitch, EmptyState, ErrorState, LoadingState, Screen, Select } from '../../../src/ui/components';
import { RemoteImage } from '../../../src/ui/meetups';
import { Banner } from '../../../src/ui/banner';
import { colors, text, heading } from '../../../src/ui/theme';
import { paidOnly } from '../../../src/ui/paidOnly';

const SPORT_OPTIONS = [{ value: 'all', label: 'Any sport' }, ...SPORTS.map((item) => ({ value: item, label: SPORT_LABEL[item] }))];

function Courts() {
  const { api, user, epoch, city, setCity, mode } = useApp();
  const [sport, setSport] = useState<Sport | 'all'>('all');
  const [message, setMessage] = useState<string | null>(null);
  const venues = useQuery(() => api.listVenues(), [epoch, user?.id]);
  const bookings = useQuery(() => (user ? api.listMyBookings() : Promise.resolve([])), [epoch, user?.id]);
  const today = courtToday(new Date());
  const shown = useMemo(
    () => (venues.data ?? []).filter((venue) => venue.city === city && (sport === 'all' || venue.sports.includes(sport))),
    [venues.data, city, sport],
  );
  const mine = (bookings.data ?? []).filter((row) => row.status === 'confirmed' && row.day >= today);
  const owner = user?.accountType === 'court_owner';

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.head}>
          <Text style={styles.title}>Courts nearby</Text>
        </View>

        {owner ? (
          <View style={styles.owner}>
            <Text style={styles.ownerTitle}>You manage courts on MOVA</Text>
            <Text style={styles.ownerBody}>See who booked, close hours you cannot open, and edit your listings.</Text>
            <Button label="Open court dashboard" tone="soft" onPress={() => router.push('/(main)/owner')} />
          </View>
        ) : null}

        <Banner
          tone="soft"
          size="compact"
          icon="tennisball-outline"
          title="Book a court in minutes"
          body="Pick a court, choose a day and an open hour, and pay to hold it."
        />

        <CitySwitch city={city} onChange={setCity} />
        <Select label="Sport" value={sport} options={SPORT_OPTIONS} onValue={(next) => setSport(next as Sport | 'all')} />

        {mine.length > 0 ? (
          <View style={styles.block}>
            <Text style={styles.section}>Your bookings</Text>
            {mine.map((row) => (
              <View key={row.id} style={styles.booking}>
                <View style={styles.flex}>
                  <Text style={styles.name}>{row.venueName.replace('[DEMO] ', '')}</Text>
                  <Text style={styles.meta}>
                    {dayLabel(row.day, today)} · {hourLabel(row.hour)} – {hourLabel(row.hour + row.hours)}
                  </Text>
                </View>
                <Button
                  label="Cancel"
                  tone="ghost"
                  accessibilityLabel={`Cancel booking at ${row.venueName}`}
                  onPress={() => {
                    setMessage(null);
                    void api
                      .cancelBooking(row.id)
                      .then(() => {
                        bookings.reload();
                        setMessage(mode === 'demo' ? 'Booking cancelled. The simulated payment was marked refunded.' : 'Booking cancelled.');
                      })
                      .catch((reason: unknown) => setMessage(reason instanceof Error ? reason.message : 'Could not cancel that booking.'));
                  }}
                />
              </View>
            ))}
          </View>
        ) : null}
        {message ? <Text accessibilityRole="text" style={styles.message}>{message}</Text> : null}

        {venues.loading && !venues.data ? <LoadingState label="Loading courts" /> : null}
        {venues.error ? <ErrorState message={venues.error} onRetry={venues.reload} /> : null}
        {!venues.loading && !venues.error && shown.length === 0 ? (
          <EmptyState
            title={`No courts listed in ${CITY_LABEL[city]} for this sport`}
            body="Try another sport or city. Court owners can list a court from a court owner account."
          />
        ) : null}
        {shown.map((venue) => (
          <View key={venue.id} style={styles.card}>
            <RemoteImage url={venue.coverUrl} style={styles.photo} label={`${venue.name} photo`} />
            <View style={styles.cardBody}>
              <View style={styles.row}>
                <Text style={styles.name}>{venue.name.replace('[DEMO] ', '')}</Text>
                <Text style={styles.price}>{priceLabel(venue.pricePerHour, venue.pricingType)}</Text>
              </View>
              <Text style={styles.meta}>
                {venue.sports.map((item) => SPORT_LABEL[item as Sport] ?? item).join(' · ')} · Open {hoursLabel(venue.openHour, venue.closeHour)}
              </Text>
              {venue.address ? <Text style={styles.meta}>{venue.address}</Text> : null}
              {venue.name.startsWith('[DEMO]') ? <Text style={styles.sample}>Sample listing, not a real business</Text> : null}
              <Button
                label="Book this court"
                accessibilityLabel={`Book ${venue.name.replace('[DEMO] ', '')}`}
                onPress={() => router.push(`/(main)/court/${venue.id}`)}
              />
            </View>
          </View>
        ))}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, paddingBottom: 128, gap: 14 },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { ...heading(32) },
  demo: { ...text(12, '700', colors.muted), borderWidth: 1, borderColor: colors.line, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3 },
  owner: { backgroundColor: colors.panel, borderWidth: 1, borderColor: colors.panelLine, borderRadius: 20, padding: 16, gap: 8 },
  ownerTitle: { ...heading(24, colors.onDark) },
  ownerBody: { ...text(14, '400', colors.onDarkMuted), lineHeight: 20 },
  block: { gap: 8 },
  section: { ...text(18, '700') },
  booking: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.bgSunken, borderRadius: 16, padding: 12 },
  flex: { flex: 1, gap: 2 },
  message: { ...text(14, '600', colors.link) },
  card: { backgroundColor: colors.bgRaised, borderRadius: 20, borderWidth: 1, borderColor: colors.line, overflow: 'hidden' },
  photo: { width: '100%', height: 150 },
  cardBody: { padding: 14, gap: 6 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 },
  name: { ...text(17, '700'), flex: 1 },
  price: { ...text(14, '700', colors.text), backgroundColor: colors.lime, borderRadius: 999, overflow: 'hidden', paddingHorizontal: 10, paddingVertical: 4 },
  meta: { ...text(13, '500', colors.muted), lineHeight: 18 },
  sample: { ...text(12, '600', colors.muted) },
});

export default paidOnly(Courts);
