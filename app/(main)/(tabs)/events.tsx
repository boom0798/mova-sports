import { router } from 'expo-router';
import { useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { fitsMe, levelFit } from '../../../src/domain/skill';
import type { EventItem } from '../../../src/domain/types';
import { useApp } from '../../../src/state/AppContext';
import { useQuery } from '../../../src/state/useQuery';
import { Banner } from '../../../src/ui/banner';
import { TicketCard } from '../../../src/ui/ticket';
import { CitySwitch, EmptyState, ErrorState, IconButton, LoadingState, Screen, SportChips } from '../../../src/ui/components';
import { PressScale } from '../../../src/ui/motion';
import { colors, text, heading } from '../../../src/ui/theme';

export default function Events() {
  const { api, city, setCity, sport, setSport, epoch, user } = useApp();
  const events = useQuery(() => api.listEvents({ city, sport, when: 'upcoming' }), [city, sport, epoch, user?.id]);
  const [myLevel, setMyLevel] = useState(false);
  const skills = user?.skills ?? {};
  const rated = Object.keys(skills).length > 0;
  const shown = (events.data ?? []).filter((event) => !myLevel || fitsMe(event.skillLevel, skills[event.sport]));
  const tag = (event: EventItem) => (event.skillLevel !== 'all' && levelFit(event.skillLevel, skills[event.sport]) === 'match' ? 'Your level' : null);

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
        {rated ? (
          <PressScale
            haptic="select"
            accessibilityRole="switch"
            accessibilityState={{ checked: myLevel }}
            accessibilityLabel="Only sessions that fit my level"
            onPress={() => setMyLevel((on) => !on)}
            style={[styles.levelToggle, myLevel && styles.levelToggleOn]}
          >
            <Text style={[styles.levelToggleText, myLevel && styles.levelToggleTextOn]}>{myLevel ? '✓ ' : ''}Fits my level</Text>
          </PressScale>
        ) : null}
        {events.loading && !events.data ? <LoadingState label="Loading sessions" /> : null}
        {events.error ? <ErrorState message={events.error} onRetry={events.reload} /> : null}
        {events.data && events.data.length === 0 ? (
          <EmptyState title="Nothing on the calendar" body="Host a session with a place, a time, and a headcount." />
        ) : null}
        {events.data && events.data.length > 0 && shown.length === 0 ? (
          <EmptyState icon="options-outline" title="Nothing at your level yet" body="Turn off Fits my level to see every session, or host one at your level." />
        ) : null}
        <View style={styles.list}>
          {shown.map((event) => (
            <TicketCard key={event.id} event={event} levelTag={tag(event)} onPress={() => router.push(`/(main)/event/${event.id}`)} />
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
  levelToggle: { alignSelf: 'flex-start', borderWidth: 1, borderColor: colors.line, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8 },
  levelToggleOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  levelToggleText: { ...text(13, '800', colors.text) },
  levelToggleTextOn: { color: colors.primaryInk },
});
