import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text } from 'react-native';
import { formatPrice } from '../../../src/domain/meetups';
import { useApp } from '../../../src/state/AppContext';
import { useQuery } from '../../../src/state/useQuery';
import { Button, EmptyState, QueryStatus, Screen, Select } from '../../../src/ui/components';
import { colors, text, heading } from '../../../src/ui/theme';
import { paidOnly } from '../../../src/ui/paidOnly';

function RaceScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { api } = useApp();
  const races = useQuery(() => api.listRaces(), [id]);
  const race = (races.data ?? []).find((item) => item.id === id);
  const [tierId, setTierId] = useState('');
  const [size, setSize] = useState('M');
  const [qty, setQty] = useState('1');
  const chosen = race?.tiers.find((tier) => tier.id === (tierId || race.tiers[0]?.id));
  const needsShirt = Boolean(chosen?.inclusions.toLowerCase().includes('shirt'));
  if (!race || !chosen) {
    return (
      <Screen>
        <ScrollView contentContainerStyle={styles.content}>
          <QueryStatus queries={[races]} label="Loading tickets" />
          {races.data && !races.error ? (
            <>
              <EmptyState title="Tickets aren't available" body="This event may have ended or been removed." />
              <Button label="See upcoming events" tone="ghost" onPress={() => router.replace('/(main)/(tabs)/discover')} />
            </>
          ) : null}
        </ScrollView>
      </Screen>
    );
  }
  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.kicker}>Sample event</Text>
        <Text style={styles.title}>{race.title}</Text>
        <Select
          label={race.kind === 'run' ? 'Distance' : 'Division'}
          value={chosen.id}
          options={race.tiers.map((tier) => ({ value: tier.id, label: `${tier.name} · ${formatPrice(tier.pricePhp)}` }))}
          onValue={setTierId}
        />
        {needsShirt ? (
          <Select label="Shirt size" value={size} options={['S', 'M', 'L', 'XL'].map((item) => ({ value: item, label: item }))} onValue={setSize} />
        ) : null}
        <Select label="Quantity" value={qty} options={['1', '2', '3', '4'].map((item) => ({ value: item, label: item }))} onValue={setQty} />
        <Text style={styles.price}>{formatPrice(chosen.pricePhp * Number(qty))}</Text>
        <Text style={styles.note}>{chosen.capacity - chosen.sold} left · {chosen.inclusions}</Text>
        <Button label="Checkout" onPress={() => router.push(`/(main)/checkout?kind=ticket&ref=${chosen.id}&qty=${qty}`)} />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 12, paddingBottom: 40 },
  kicker: { ...text(12, '700', colors.muted) },
  title: { ...heading(32) },
  price: { ...heading(28) },
  note: { ...text(14, '500', colors.muted) },
});

export default paidOnly(RaceScreen);
