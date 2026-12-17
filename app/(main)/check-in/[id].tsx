import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text } from 'react-native';
import { checkInProblem, whenLabel } from '../../../src/domain/series';
import { useApp } from '../../../src/state/AppContext';
import { useQuery } from '../../../src/state/useQuery';
import { Button, EmptyState, ErrorState, Field, LoadingState, Screen } from '../../../src/ui/components';
import { colors, text } from '../../../src/ui/theme';

export default function CheckIn() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { api, epoch } = useApp();
  const roster = useQuery(() => api.listRsvps(id), [id, epoch]);
  const event = useQuery(() => api.getEvent(id), [id, epoch]);
  const waiting = event.data ? checkInProblem(event.data) : null;
  const [token, setToken] = useState('');
  const [message, setMessage] = useState<string | null>(null);

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        {event.data ? <Text style={styles.title}>{event.data.title} · {whenLabel(event.data)}</Text> : null}
        {waiting ? (
          <EmptyState icon="calendar-outline" title="No date yet" body={`${waiting} Set it from the session page.`} />
        ) : (
          <>
            <Text style={styles.lead}>
              Paste a player’s attendance code, or mark someone who is going. Camera scanning needs a device build; the code itself is the same QR they show on their phone. Check-in is idempotent.
            </Text>
            <Field label="Attendance code" value={token} onChangeText={setToken} autoCapitalize="none" />
            <Button
              label="Check in code"
              onPress={() => {
                void api
                  .checkIn(id, token)
                  .then((result) => setMessage(result.already ? `${result.name} was already checked in.` : `${result.name} is checked in.`))
                  .then(() => roster.reload())
                  .catch((error: unknown) => setMessage(error instanceof Error ? error.message : 'Check-in failed.'));
              }}
            />
            {roster.loading && !roster.data ? <LoadingState label="Loading roster" /> : null}
            {roster.error ? <ErrorState message={roster.error} onRetry={roster.reload} /> : null}
            {roster.data?.filter((person) => person.status === 'going').map((person) => (
              <Button
                key={person.userId}
                label={person.checkedIn ? `${person.displayName} · in` : `Mark ${person.displayName}`}
                tone="ghost"
                disabled={person.checkedIn}
                onPress={() => {
                  void api.markAttended(id, person.userId).then((result) => {
                    setMessage(result.already ? `${result.name} was already in.` : `${result.name} is checked in.`);
                    roster.reload();
                  }).catch((error: unknown) => setMessage(error instanceof Error ? error.message : 'Could not mark them.'));
                }}
              />
            ))}
          </>
        )}
        {message ? <Text accessibilityRole="text" style={styles.message}>{message}</Text> : null}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 10, paddingBottom: 40 },
  title: { ...text(15, '700') },
  lead: { ...text(14, '400', colors.muted), lineHeight: 20 },
  message: { ...text(14, '600', colors.link) },
});
