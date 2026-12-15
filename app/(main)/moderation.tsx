import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useApp } from '../../src/state/AppContext';
import { useQuery } from '../../src/state/useQuery';
import { Button, EmptyState, ErrorState, LoadingState, Screen } from '../../src/ui/components';
import { colors, text } from '../../src/ui/theme';

export default function Moderation() {
  const { api, epoch, user } = useApp();
  const reports = useQuery(() => api.listReports(), [epoch, user?.id]);
  const open = (reports.data ?? []).filter((report) => report.status === 'open');

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.lead}>
          Owners and moderators see reports for their communities and their group chats. Hosts see reports from their session chats. Stewards see the city queue. Hide takes a post off the pulse, or a message out of its chat.
        </Text>
        {reports.loading && !reports.data ? <LoadingState label="Loading reports" /> : null}
        {reports.error ? <ErrorState message={reports.error} onRetry={reports.reload} /> : null}
        {reports.data && open.length === 0 ? <EmptyState title="Queue is clear" body="New reports from players will show up here." /> : null}
        {open.map((report) => (
          <View key={report.id} style={styles.card}>
            <Text style={styles.title}>
              {report.reason} · {report.targetType}
            </Text>
            <Text style={styles.body}>{report.details || 'No extra detail.'}</Text>
            <Text style={styles.meta}>
              From {report.reporterName} · {report.targetId}
            </Text>
            <View style={styles.row}>
              <Button label="Hide" onPress={() => void api.resolveReport(report.id, 'hide').then(() => reports.reload())} />
              <Button label="Dismiss" tone="ghost" onPress={() => void api.resolveReport(report.id, 'dismiss').then(() => reports.reload())} />
            </View>
          </View>
        ))}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 12, paddingBottom: 32 },
  lead: { ...text(14, '400', colors.muted), lineHeight: 20 },
  card: { backgroundColor: colors.bgRaised, borderRadius: 14, padding: 12, gap: 6, borderWidth: 1, borderColor: colors.line },
  title: { ...text(16, '700') },
  body: { ...text(14), lineHeight: 20 },
  meta: { ...text(12, '500', colors.muted) },
  row: { flexDirection: 'row', gap: 8 },
});
