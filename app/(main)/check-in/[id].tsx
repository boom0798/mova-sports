import { useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useApp } from '../../../src/state/AppContext';
import { useQuery } from '../../../src/state/useQuery';
import { Celebration } from '../../../src/ui/celebrate';
import { Avatar, Button, ErrorState, Field, Icon, LoadingState, Screen } from '../../../src/ui/components';
import { PressScale } from '../../../src/ui/motion';
import { colors, heading, kicker, text } from '../../../src/ui/theme';

export default function CheckIn() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { api, epoch } = useApp();
  const event = useQuery(() => api.getEvent(id), [id, epoch]);
  const roster = useQuery(() => api.listRsvps(id), [id, epoch]);
  const [token, setToken] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [party, setParty] = useState<string | null>(null);
  const going = (roster.data ?? []).filter((person) => person.status === 'going');
  const inCount = going.filter((person) => person.checkedIn).length;

  const landed = (result: { already: boolean; name: string }) => {
    if (result.already) setMessage(`${result.name} was already checked in.`);
    else {
      setMessage(`${result.name} is checked in.`);
      setParty(result.name);
    }
    roster.reload();
  };
  const done = useCallback(() => setParty(null), []);

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.head}>
          <Text style={kicker(colors.brand)}>Door list</Text>
          <Text style={heading(32)} numberOfLines={2}>
            {event.data?.title ?? 'Check in'}
          </Text>
          {roster.data ? (
            <View style={styles.count}>
              <Text style={heading(44, colors.brand)}>{inCount}</Text>
              <Text style={styles.countText}>of {going.length} checked in</Text>
            </View>
          ) : null}
        </View>
        <Text style={styles.lead}>
          Paste a player's pass code, or tap someone who is going. Camera scanning needs a device build; the code is the same one on their pass. Checking someone in twice does nothing.
        </Text>
        <Field label="Pass code" value={token} onChangeText={setToken} autoCapitalize="none" />
        <Button
          label="Check in code"
          icon="scan-outline"
          onPress={() => {
            void api
              .checkIn(id, token)
              .then((result) => {
                setToken('');
                landed(result);
              })
              .catch((error: unknown) => setMessage(error instanceof Error ? error.message : 'Check-in failed.'));
          }}
        />
        {message ? (
          <Text accessibilityRole="alert" style={styles.message}>
            {message}
          </Text>
        ) : null}
        {roster.loading && !roster.data ? <LoadingState label="Loading roster" /> : null}
        {roster.error ? <ErrorState message={roster.error} onRetry={roster.reload} /> : null}
        {going.map((person) => (
          <PressScale
            key={person.userId}
            accessibilityRole="button"
            accessibilityLabel={person.checkedIn ? `${person.displayName}, checked in` : `Check in ${person.displayName}`}
            disabled={person.checkedIn}
            haptic="select"
            style={[styles.person, person.checkedIn && styles.personIn]}
            onPress={() => {
              void api
                .markAttended(id, person.userId)
                .then(landed)
                .catch((error: unknown) => setMessage(error instanceof Error ? error.message : 'Could not check them in.'));
            }}
          >
            <Avatar name={person.displayName} color={colors.limeInk} size={36} />
            <View style={styles.flex}>
              <Text style={styles.name}>{person.displayName}</Text>
              <Text style={styles.meta}>@{person.username}</Text>
            </View>
            {person.checkedIn ? (
              <View style={styles.inPill}>
                <Icon name="checkmark" size={14} color={colors.primaryInk} />
                <Text style={styles.inText}>In</Text>
              </View>
            ) : (
              <Text style={styles.tap}>Check in</Text>
            )}
          </PressScale>
        ))}
      </ScrollView>
      {party ? (
        <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
          <Celebration title="Checked in" body={`${party} is in.`} duration={1800} onDone={done} />
        </View>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 12, paddingBottom: 40 },
  head: { gap: 4 },
  count: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, marginTop: 4 },
  countText: { ...text(15, '700', colors.muted), marginBottom: 8 },
  lead: { ...text(14, '400', colors.muted), lineHeight: 20 },
  message: { ...text(14, '700', colors.brand) },
  flex: { flex: 1 },
  person: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.bgRaised, borderRadius: 18, borderWidth: 1, borderColor: colors.line, padding: 12 },
  personIn: { backgroundColor: colors.panel, borderColor: colors.panelLine },
  name: { ...text(15, '800') },
  meta: { ...text(13, '500', colors.muted) },
  tap: { ...text(14, '800', colors.brand) },
  inPill: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: colors.primary, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5 },
  inText: { ...text(13, '800', colors.primaryInk) },
});
