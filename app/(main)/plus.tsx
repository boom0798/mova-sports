import { router } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { moneyConfig } from '../../src/domain/fees';
import { formatPrice } from '../../src/domain/meetups';
import { plusPerks } from '../../src/domain/payments';
import { useApp } from '../../src/state/AppContext';
import { useQuery } from '../../src/state/useQuery';
import { Button, QueryStatus, Screen } from '../../src/ui/components';
import { colors, text, heading } from '../../src/ui/theme';

export default function Plus() {
  const { api } = useApp();
  const status = useQuery(() => api.plusStatus(), []);
  const perks = plusPerks(Boolean(status.data?.active));
  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>MOVA Plus</Text>
        <Text style={styles.price}>{formatPrice(moneyConfig.plusMonthlyPhp)} / month</Text>
        <Text style={styles.lead}>Free MOVA stays complete. Plus adds a priority waitlist window, a couple of extra attendance stats, and a partner code. It does not sell a verified ranking.</Text>
        <View style={styles.card}>
          <Text style={styles.item}>{perks.earlyAccess ? 'Early access is on' : 'Priority waitlist when a full session opens'}</Text>
          <Text style={styles.item}>{perks.extraStats ? 'Extra attendance stats are on' : 'Extra attendance stats, still not official results'}</Text>
          <Text style={styles.item}>{perks.partnerCodes ? `Partner code ${status.data?.code}` : 'A partner discount code'}</Text>
          <Text style={styles.item}>Verified rankings are not included.</Text>
        </View>
        <QueryStatus queries={[status]} label="Checking your membership" />
        {!status.data ? null : status.data.active ? (
          <Text style={styles.on}>You are on MOVA Plus in this demo. No real subscription was billed.</Text>
        ) : (
          <Button label="Start simulated membership" onPress={() => router.push('/(main)/checkout?kind=plus&ref=plus')} />
        )}
        <Button label={status.loading ? 'Refreshing…' : 'Refresh status'} tone="ghost" disabled={status.loading} onPress={() => status.reload()} />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 12, paddingBottom: 40 },
  title: { ...heading(34) },
  price: { ...heading(28) },
  lead: { ...text(15), lineHeight: 22 },
  card: { backgroundColor: colors.bgRaised, borderRadius: 16, borderWidth: 1, borderColor: colors.line, padding: 14, gap: 8 },
  item: { ...text(15) },
  on: { ...text(14, '700', colors.link) },
});
