import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { checkedIn, justCheckedIn, sessionPass } from '../../../src/domain/pass';
import { SPORT_LABEL } from '../../../src/domain/sports';
import { useApp } from '../../../src/state/AppContext';
import { useQuery } from '../../../src/state/useQuery';
import { Celebration } from '../../../src/ui/celebrate';
import { Button, EmptyState, QueryStatus, Screen } from '../../../src/ui/components';
import { BoardingPass } from '../../../src/ui/pass';
import { colors, text } from '../../../src/ui/theme';

/** How often an open pass asks whether the host has scanned it yet. */
const POLL_MS = 6000;

export default function PassScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { api, epoch, user } = useApp();
  const event = useQuery(() => api.getEvent(id), [id, epoch]);
  const roster = useQuery(() => api.listRsvps(id), [id, epoch]);
  const isIn = checkedIn(roster.data, user?.id);
  const seen = useRef<boolean | null>(null);
  const [party, setParty] = useState(false);
  const reloadRoster = roster.reload;

  useEffect(() => {
    if (!roster.data) return;
    if (justCheckedIn(seen.current, isIn)) setParty(true);
    seen.current = isIn;
  }, [roster.data, isIn]);

  useEffect(() => {
    if (isIn || !event.data || event.data.myStatus !== 'going') return;
    const timer = setInterval(() => reloadRoster(), POLL_MS);
    return () => clearInterval(timer);
  }, [isIn, event.data, reloadRoster]);

  const done = useCallback(() => setParty(false), []);
  const pass = event.data ? sessionPass(event.data, SPORT_LABEL[event.data.sport]) : null;

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        <QueryStatus queries={[event]} label="Loading your pass" />
        {event.data && !pass ? (
          <>
            <EmptyState
              icon="ticket-outline"
              title={event.data.myStatus === 'waitlist' ? "You're on the waitlist" : 'No pass for this session'}
              body={event.data.myStatus === 'waitlist' ? 'Your pass appears here if a spot opens up.' : 'RSVP first and your pass shows up here.'}
            />
            <Button label="Open the session" tone="ghost" onPress={() => router.replace(`/(main)/event/${id}`)} />
          </>
        ) : null}
        {pass ? (
          <>
            <BoardingPass pass={pass} checkedIn={isIn} />
            {!isIn ? <Text style={styles.note}>This pass turns green when the host scans it.</Text> : null}
            <Button label="Session details" tone="ghost" icon="information-circle-outline" onPress={() => router.push(`/(main)/event/${id}`)} />
          </>
        ) : null}
      </ScrollView>
      {party ? (
        <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
          <Celebration title="You're in" body={pass ? `${pass.title}. Have a great session.` : undefined} onDone={done} />
        </View>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, paddingBottom: 60, gap: 14 },
  note: { ...text(13, '600', colors.muted), textAlign: 'center' },
});
