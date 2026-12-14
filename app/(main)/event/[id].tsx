import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Linking, ScrollView, StyleSheet, Text, View } from 'react-native';
import { CITY_LABEL, SPORT_LABEL } from '../../../src/domain/sports';
import { formatWhen } from '../../../src/domain/time';
import { useApp } from '../../../src/state/AppContext';
import { useAuthGate } from '../../../src/state/AuthGate';
import { useQuery } from '../../../src/state/useQuery';
import { spotsLeft } from '../../../src/domain/meetups';
import { priceLabel } from '../../../src/domain/pricing';
import { Button, EmptyState, ErrorState, LoadingState, Pill, Screen } from '../../../src/ui/components';
import { RemoteImage } from '../../../src/ui/meetups';
import { AttendanceQr } from '../../../src/ui/qr';
import { colors, text } from '../../../src/ui/theme';

export default function EventScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { api, user, epoch } = useApp();
  const { requireAuth } = useAuthGate();
  const event = useQuery(() => api.getEvent(id), [id, epoch]);
  const roster = useQuery(() => api.listRsvps(id), [id, epoch]);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const item = event.data;
  const canManage = Boolean(item && user && (item.hostId === user.id || user.isSteward));

  function act(run: () => Promise<unknown>) {
    setBusy(true);
    setMessage(null);
    void run()
      .then(() => {
        event.reload();
        roster.reload();
      })
      .catch((reason: unknown) => setMessage(reason instanceof Error ? reason.message : 'That did not work.'))
      .finally(() => setBusy(false));
  }

  const mapUrl = item?.lat != null && item.lng != null ? `https://www.openstreetmap.org/?mlat=${item.lat}&mlon=${item.lng}#map=16/${item.lat}/${item.lng}` : null;

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        {event.loading && !item ? <LoadingState label="Loading session" /> : null}
        {event.error ? <ErrorState message={event.error} onRetry={event.reload} /> : null}
        {!event.loading && !item ? <EmptyState title="Session not found" body="It may have been removed." /> : null}
        {item ? (
          <>
            <RemoteImage url={item.coverUrl} style={styles.cover} label={`${item.title} cover`} />
            <Text style={styles.title}>{item.title}</Text>
            <Text style={styles.meta}>
              {priceLabel(item.pricePhp, item.pricingType)} · {spotsLeft(item.capacity, item.goingCount)} spots left
            </Text>
            {canManage ? (
              <Button label="Edit cover" tone="ghost" onPress={() => router.push(`/(main)/media?kind=event&id=${item.id}`)} />
            ) : null}
            <Button
              label={item.saved ? 'Saved' : 'Save meetup'}
              tone="ghost"
              onPress={() => requireAuth(() => void api.toggleSave(item.id).then(() => event.reload()))}
            />
            <View style={styles.row}>
              <Pill label={SPORT_LABEL[item.sport]} />
              <Pill label={CITY_LABEL[item.city]} tone="muted" />
              {item.myStatus === 'going' ? <Pill label="Going" /> : null}
              {item.myStatus === 'waitlist' ? <Pill label="Waitlist" tone="warn" /> : null}
            </View>
            <Text style={styles.when}>{formatWhen(item.startsAt, item.timezone)}</Text>
            <Text style={styles.body}>{item.description}</Text>
            <Text style={styles.meta}>
              {item.locationName}
              {item.address ? ` · ${item.address}` : ''}
            </Text>
            <Text style={styles.meta}>
              {item.goingCount}/{item.capacity} going · {item.waitlistCount} on the waitlist · hosted by {item.host.displayName}
            </Text>
            {item.communityName ? <Text style={styles.meta}>Community: {item.communityName}</Text> : null}
            {mapUrl ? <Button label="Open map" tone="ghost" onPress={() => void Linking.openURL(mapUrl)} /> : null}
            <View style={styles.row}>
              {item.myStatus === 'going' || item.myStatus === 'waitlist' ? (
                <Button label="Cancel RSVP" tone="ghost" disabled={busy} onPress={() => requireAuth(() => act(() => api.cancelRsvp(item.id)))} />
              ) : (
                <Button
                  label={item.pricePhp ? 'Checkout' : item.goingCount >= item.capacity ? 'Join waitlist' : 'RSVP'}
                  disabled={busy}
                  onPress={() =>
                    requireAuth(() => {
                      if (item.pricingType !== 'free' && item.pricePhp) router.push(`/(main)/checkout?kind=session&ref=${item.id}&qty=1`);
                      else act(() => api.rsvp(item.id));
                    })
                  }
                />
              )}
              {canManage ? <Button label="Check in" tone="ghost" onPress={() => router.push(`/(main)/check-in/${item.id}`)} /> : null}
            </View>
            {item.myStatus === 'going' && item.myToken ? (
              <View style={styles.qrBlock}>
                <Text style={styles.heading}>Your attendance code</Text>
                <Text style={styles.meta}>Show this to the host. It only works while you are marked going.</Text>
                <AttendanceQr value={item.myToken} />
              </View>
            ) : null}
            <Text style={styles.heading}>Going</Text>
            {roster.data?.filter((person) => person.status === 'going').map((person) => (
              <Text key={person.userId} style={styles.name}>
                {person.displayName}
                {person.checkedIn ? ' · checked in' : ''}
              </Text>
            ))}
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

const styles = StyleSheet.create({
  content: { padding: 16, gap: 10, paddingBottom: 40 },
  title: { ...text(26, '700') },
  cover: { width: '100%', height: 180, borderRadius: 20, backgroundColor: colors.bgSunken },
  row: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  when: { ...text(16, '700', colors.link) },
  body: { ...text(15), lineHeight: 22 },
  meta: { ...text(13, '500', colors.muted), lineHeight: 18 },
  heading: { ...text(16, '700'), marginTop: 8 },
  name: { ...text(15) },
  qrBlock: { gap: 8 },
  message: { ...text(14, '600', colors.link) },
});
