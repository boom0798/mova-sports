import { router } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { moneyConfig } from '../../src/domain/fees';
import { formatPrice } from '../../src/domain/meetups';
import { plusPerks } from '../../src/domain/payments';
import { useApp } from '../../src/state/AppContext';
import { useQuery } from '../../src/state/useQuery';
import { Button, Icon, Pill, QueryStatus, Screen } from '../../src/ui/components';
import { colors, text, heading, kicker } from '../../src/ui/theme';
import { paidOnly } from '../../src/ui/paidOnly';

function Plus() {
  const { api } = useApp();
  const status = useQuery(() => api.plusStatus(), []);
  const perks = plusPerks(Boolean(status.data?.active));
  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.badgeRow}>
          <Icon name="diamond-outline" size={18} color={colors.gold} />
          <Text style={styles.kicker}>MEMBERSHIP</Text>
        </View>
        <Text style={styles.title}>MOVA Plus</Text>
        <Text style={styles.price}>{formatPrice(moneyConfig.plusMonthlyPhp)} / month</Text>
        <Text style={styles.lead}>Free MOVA stays complete. Plus adds a priority waitlist window, a couple of extra attendance stats, and a partner code. It does not sell a verified ranking.</Text>
        <View style={styles.card}>
          {[
            perks.earlyAccess ? 'Early access is on' : 'Priority waitlist when a full session opens',
            perks.extraStats ? 'Extra attendance stats are on' : 'Extra attendance stats, still not official results',
            perks.partnerCodes ? `Partner code ${status.data?.code}` : 'A partner discount code',
          ].map((perk) => (
            <View key={perk} style={styles.perk}>
              <Icon name="checkmark-circle" size={18} color={colors.gold} />
              <Text style={styles.item}>{perk}</Text>
            </View>
          ))}
          <Text style={styles.note}>Verified rankings are not included.</Text>
        </View>
        <QueryStatus queries={[status]} label="Checking your membership" />
        {!status.data ? null : status.data.active ? (
          <View style={styles.onRow}>
            <Pill label="PLUS MEMBER" tone="gold" />
            <Text style={styles.on}>You are on MOVA Plus in this demo. No real subscription was billed.</Text>
          </View>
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
  badgeRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  kicker: { ...kicker(colors.gold) },
  title: { ...heading(34) },
  price: { ...heading(28, colors.gold) },
  lead: { ...text(15), lineHeight: 22 },
  // Gold marks the paid tier only, so it reads as earned.
  card: { backgroundColor: colors.goldSoft, borderRadius: 20, borderWidth: 1, borderColor: colors.goldLine, padding: 16, gap: 10 },
  perk: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  item: { ...text(15), flexShrink: 1 },
  note: { ...text(13, '400', colors.muted) },
  onRow: { gap: 8 },
  on: { ...text(14, '700', colors.gold) },
});

export default paidOnly(Plus);
