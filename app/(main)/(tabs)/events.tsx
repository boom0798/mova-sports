import { router } from 'expo-router';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { collapseSeries } from '../../../src/domain/series';
import { useApp } from '../../../src/state/AppContext';
import { useQuery } from '../../../src/state/useQuery';
import { Banner } from '../../../src/ui/banner';
import { TicketCard } from '../../../src/ui/ticket';
import { CitySwitch, EmptyState, ErrorState, IconButton, LoadingState, Screen, SportChips } from '../../../src/ui/components';
import { colors, text, heading } from '../../../src/ui/theme';

export default function Events() {
  const { api, city, setCity, sport, setSport, epoch, user } = useApp();
  const events = useQuery(() => api.listEvents({ city, sport, when: 'upcoming' }), [city, sport, epoch, user?.id]);

  return (
    <Screen>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl tintColor={colors.link} refreshing={events.loading && !!events.data} onRefresh={events.reload} />}
      >
        <View style={styles.top}>
          <Text style={styles.title}>Sessions</Text>
          <IconButton label="Host" onPress={() => router.push('/(main)/create')} />
        </View>
        <Text style={styles.lead}>Times are shown in each session’s timezone. Capacity is real — a full list goes to the waitlist.</Text>
        <CitySwitch city={city} onChange={setCity} />
        <Banner
          size="compact"
          icon="megaphone-outline"
          title="Got a game in mind?"
          body="Host it, and players nearby can join."
          onPress={() => router.push('/(main)/create')}
        />
        <SportChips sport={sport} onChange={setSport} />
        {events.loading && !events.data ? <LoadingState label="Loading sessions" /> : null}
        {events.error ? <ErrorState message={events.error} onRetry={events.reload} /> : null}
        {events.data && events.data.length === 0 ? (
          <EmptyState title="Nothing on the calendar" body="Host a session with a place, a time, and a headcount." />
        ) : null}
        <View style={styles.list}>
          {collapseSeries(events.data ?? []).map((event) => (
            <TicketCard key={event.id} event={event} onPress={() => router.push(`/(main)/event/${event.id}`)} />
          ))}
        </View>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 12, paddingBottom: 32 },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { ...heading(34) },
  lead: { ...text(14, '400', colors.muted), lineHeight: 20 },
  list: { gap: 12 },
});
