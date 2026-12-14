import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useApp } from '../../src/state/AppContext';
import { useQuery } from '../../src/state/useQuery';
import { Button, EmptyState, ErrorState, LoadingState, Screen } from '../../src/ui/components';
import { colors, text } from '../../src/ui/theme';

export default function Inbox() {
  const { api, epoch, user } = useApp();
  const [tab, setTab] = useState<'activity' | 'notes'>('activity');
  const notes = useQuery(() => api.listNotes(), [epoch, user?.id]);
  const activity = useQuery(() => api.listNotifications(), [epoch, user?.id]);

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.row}>
          <Button label="Activity" tone={tab === 'activity' ? 'lime' : 'ghost'} onPress={() => setTab('activity')} />
          <Button label="Notes" tone={tab === 'notes' ? 'lime' : 'ghost'} onPress={() => setTab('notes')} />
          <Button
            label="Mark read"
            tone="ghost"
            onPress={() => {
              void api.markAllNotificationsRead().then(() => {
                activity.reload();
                notes.reload();
              });
            }}
          />
        </View>
        {tab === 'activity' ? (
          <>
            {activity.loading && !activity.data ? <LoadingState label="Loading activity" /> : null}
            {activity.error ? <ErrorState message={activity.error} onRetry={activity.reload} /> : null}
            {activity.data && activity.data.length === 0 ? (
              <EmptyState title="No activity yet" body="RSVPs, comments, and waitlist moves land here." />
            ) : null}
            {activity.data?.map((item) => (
              <View key={item.id} style={styles.card}>
                <Text style={styles.title}>{item.title}</Text>
                <Text style={styles.body}>{item.body}</Text>
                <Text style={styles.meta}>{item.readAt ? 'Read' : 'New'}</Text>
              </View>
            ))}
          </>
        ) : (
          <>
            {notes.loading && !notes.data ? <LoadingState label="Loading notes" /> : null}
            {notes.error ? <ErrorState message={notes.error} onRetry={notes.reload} /> : null}
            {notes.data && notes.data.length === 0 ? (
              <EmptyState title="No notes" body="Notes are short messages between players who allow them." />
            ) : null}
            {notes.data?.map((note) => (
              <View key={note.id} style={styles.card}>
                <Text style={styles.title}>
                  {note.senderName} → {note.recipientName}
                </Text>
                <Text style={styles.body}>{note.body}</Text>
              </View>
            ))}
          </>
        )}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 12, paddingBottom: 32 },
  row: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  card: { backgroundColor: colors.bgRaised, borderRadius: 14, padding: 12, gap: 4, borderWidth: 1, borderColor: colors.line },
  title: { ...text(15, '700') },
  body: { ...text(14), lineHeight: 20 },
  meta: { ...text(12, '600', colors.link) },
});
