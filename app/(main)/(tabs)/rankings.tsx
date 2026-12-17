import { router } from 'expo-router';
import { useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { ATTENDANCE_DISCLAIMER, PICKLEBALL_NOTE, VERIFIED_RESULTS_NOTE, boardTitle } from '../../../src/domain/sports';
import type { Sport } from '../../../src/domain/types';
import { useApp } from '../../../src/state/AppContext';
import { useQuery } from '../../../src/state/useQuery';
import { Avatar, CitySwitch, EmptyState, ErrorState, LoadingState, Screen, SportChips } from '../../../src/ui/components';
import { colors, text, heading } from '../../../src/ui/theme';

export default function Rankings() {
  const { api, city, setCity, epoch } = useApp();
  const [sport, setSport] = useState<Sport>('pickleball');
  const board = useQuery(() => api.board(sport, city), [sport, city, epoch]);

  return (
    <Screen>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl tintColor={colors.link} refreshing={board.loading && !!board.data} onRefresh={board.reload} />}
      >
        <Text style={styles.title}>Attendance</Text>
        <Text style={styles.lead}>{boardTitle(sport)} in {city === 'davao' ? 'Davao' : 'Tagum'}.</Text>
        <View style={styles.note} accessibilityRole="text">
          <Text style={styles.noteText}>{ATTENDANCE_DISCLAIMER}</Text>
          {sport === 'pickleball' ? <Text style={styles.noteText}>{PICKLEBALL_NOTE}</Text> : null}
        </View>
        <CitySwitch city={city} onChange={setCity} />
        <SportChips sport={sport} allowAll={false} onChange={(next) => { if (next !== 'all') setSport(next); }} />
        {board.loading && !board.data ? <LoadingState label="Counting check-ins" /> : null}
        {board.error ? <ErrorState message={board.error} onRetry={board.reload} /> : null}
        {board.data && board.data.length === 0 ? (
          <EmptyState title="No check-ins yet" body="The board only counts players who were checked in. It stays empty rather than invent a ranking." />
        ) : null}
        <View style={styles.list}>
          {board.data?.map((row, index) => (
            <View key={row.userId} style={styles.row}>
              <Text style={styles.rank}>{index + 1}</Text>
              <Avatar name={row.displayName} color={colors.brand} size={36} />
              <View style={styles.flex}>
                <Text style={styles.name} onPress={() => router.push(`/(main)/user/${row.userId}`)}>
                  {row.displayName}
                  {row.demo ? ' · demo' : ''}
                </Text>
                <Text style={styles.meta}>{row.sessions} checked-in sessions</Text>
              </View>
            </View>
          ))}
        </View>
        <Text style={styles.footer}>{VERIFIED_RESULTS_NOTE}</Text>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 12, paddingBottom: 32 },
  title: { ...heading(34) },
  lead: { ...text(15, '600') },
  note: { backgroundColor: colors.bgSunken, borderRadius: 16, padding: 14, gap: 8, borderWidth: 1, borderColor: colors.line },
  noteText: { ...text(13, '500', colors.text), lineHeight: 19 },
  list: { gap: 10 },
  row: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  rank: { ...text(16, '700', colors.link), width: 24 },
  flex: { flex: 1 },
  name: { ...text(15, '700') },
  meta: { ...text(12, '500', colors.muted) },
  footer: { ...text(13, '500', colors.muted), lineHeight: 19 },
});
