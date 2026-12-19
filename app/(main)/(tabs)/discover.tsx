import { PAID_FEATURES } from '../../../src/domain/features';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text } from 'react-native';
import { dateStrip, dayKey } from '../../../src/domain/meetups';
import { SPORT_LABEL } from '../../../src/domain/sports';
import { SPORTS, type Sport } from '../../../src/domain/types';
import { useApp } from '../../../src/state/AppContext';
import { useQuery } from '../../../src/state/useQuery';
import { EmptyState, QueryStatus, Screen, Select } from '../../../src/ui/components';
import { TicketCard } from '../../../src/ui/ticket';
import { colors, text, heading } from '../../../src/ui/theme';

export default function Discover() {
  const { api, user, epoch, city, setCity } = useApp();
  const [sport, setSport] = useState<Sport | 'all'>('all');
  const [day, setDay] = useState('any');
  const [skill, setSkill] = useState('all');
  const [go, setGo] = useState('sessions');
  const events = useQuery(() => api.listEvents({ city, sport: 'all', when: 'upcoming' }), [epoch, city, user?.id]);
  const days = useMemo(() => dateStrip(new Date(), 7), []);
  const shown = (events.data ?? []).filter((event) => {
    if (sport !== 'all' && event.sport !== sport) return false;
    if (skill !== 'all' && event.skillLevel !== skill && event.skillLevel !== 'all') return false;
    if (day !== 'any' && dayKey(event.startsAt, event.timezone) !== day) return false;
    return true;
  });

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>Upcoming events</Text>
        <Select
          label="Go to"
          value={go}
          options={[
            { value: 'sessions', label: 'Sessions' },
            ...(PAID_FEATURES
              ? [
                  { value: 'venues', label: 'Courts nearby' },
                  { value: 'run', label: 'Fun run tickets' },
                  { value: 'plus', label: 'MOVA Plus' },
                ]
              : []),
            { value: 'feed', label: 'Activity feed' },
          ]}
          onValue={(next) => {
            setGo(next);
            if (next === 'venues') router.push('/(main)/(tabs)/courts');
            if (next === 'run') router.push('/(main)/race/race-river');
            if (next === 'plus') router.push('/(main)/plus');
            if (next === 'feed') router.push('/(main)/(tabs)/feed');
          }}
        />
        <Select label="City" value={city} options={[{ value: 'tagum', label: 'Tagum' }, { value: 'davao', label: 'Davao' }]} onValue={(next) => setCity(next as 'davao' | 'tagum')} />
        <Select label="Sport" value={sport} options={[{ value: 'all', label: 'All sports' }, ...SPORTS.map((item) => ({ value: item, label: SPORT_LABEL[item] }))]} onValue={(next) => setSport(next as Sport | 'all')} />
        <Select label="Date" value={day} options={[{ value: 'any', label: 'Any day' }, ...days.map((chip) => ({ value: chip.key, label: chip.label }))]} onValue={setDay} />
        <Select label="Level" value={skill} options={['all', 'beginner', 'intermediate', 'competitive'].map((item) => ({ value: item, label: item === 'all' ? 'Any level' : item }))} onValue={setSkill} />
        {shown.map((event) => (
          <TicketCard key={event.id} event={event} onPress={() => router.push(`/(main)/event/${event.id}`)} />
        ))}
        <QueryStatus queries={[events]} label="Loading sessions" />
        {events.data && !events.error && shown.length === 0 ? (
          <EmptyState
            title={(events.data ?? []).length === 0 ? 'No upcoming sessions yet' : 'No sessions match'}
            body={(events.data ?? []).length === 0 ? 'New sessions in this city show up here.' : 'Try another day, sport or level.'}
          />
        ) : null}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, paddingBottom: 120, gap: 8 },
  title: { ...heading(34) },
  demo: { ...text(12, '700', colors.muted) },
  card: { ...text(16, '700'), backgroundColor: colors.bgRaised, borderRadius: 16, borderWidth: 1, borderColor: colors.line, padding: 14 },
  meta: { ...text(13, '500', colors.muted) },
});
