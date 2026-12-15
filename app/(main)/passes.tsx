import { router } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { courtToday } from '../../src/domain/courts';
import { courtPass, sessionPass, walletPasses } from '../../src/domain/pass';
import { SPORT_LABEL } from '../../src/domain/sports';
import { useApp } from '../../src/state/AppContext';
import { useQuery } from '../../src/state/useQuery';
import { Button, EmptyState, QueryStatus, Screen } from '../../src/ui/components';
import { FadeIn } from '../../src/ui/motion';
import { BoardingPass } from '../../src/ui/pass';
import { colors, heading, text } from '../../src/ui/theme';

export default function Passes() {
  const { api, epoch, user } = useApp();
  const events = useQuery(() => api.listEvents({ city: 'all', sport: 'all', when: 'upcoming' }), [epoch, user?.id]);
  const bookings = useQuery(() => (user ? api.listMyBookings() : Promise.resolve([])), [epoch, user?.id]);
  const today = courtToday(new Date());
  const passes = walletPasses([
    ...(events.data ?? []).map((event) => sessionPass(event, SPORT_LABEL[event.sport])),
    ...(bookings.data ?? []).filter((booking) => booking.day >= today).map((booking) => courtPass(booking, today)),
  ]);
  const ready = Boolean(events.data && bookings.data);

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>Your passes</Text>
        <Text style={styles.lead}>Sessions you're going to and courts you booked. Open a session pass at the door so the host can scan it.</Text>
        <QueryStatus queries={[events, bookings]} label="Loading your passes" />
        {ready && passes.length === 0 ? (
          <>
            <EmptyState icon="ticket-outline" title="No passes yet" body="RSVP to a session or book a court and your pass shows up here." />
            <Button label="Find a session" icon="search" onPress={() => router.push('/(main)/(tabs)/events')} />
          </>
        ) : null}
        {passes.map((pass, index) => (
          <FadeIn key={pass.id} delay={index * 60}>
            <View>
              <BoardingPass pass={pass} compact onPress={() => router.push(pass.href as never)} />
            </View>
          </FadeIn>
        ))}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, paddingBottom: 60, gap: 14 },
  title: { ...heading(34) },
  lead: { ...text(14, '500', colors.muted), lineHeight: 20 },
});
