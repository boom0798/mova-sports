import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { courtToday, dayLabel, hourLabel } from '../../src/domain/courts';
import { formatPrice } from '../../src/domain/meetups';
import { useApp } from '../../src/state/AppContext';
import { useQuery } from '../../src/state/useQuery';
import { Button, QueryStatus, Screen, Select } from '../../src/ui/components';
import { colors, text, heading } from '../../src/ui/theme';
import { paidOnly } from '../../src/ui/paidOnly';

function Checkout() {
  const params = useLocalSearchParams<{ kind?: string; ref?: string; qty?: string; day?: string; hour?: string }>();
  const kind = (params.kind ?? 'session') as 'session' | 'venue' | 'ticket' | 'plus' | 'merch';
  const ref = params.ref ?? '';
  const [qty, setQty] = useState(params.qty ?? '1');
  const { api, mode } = useApp();
  const slot = kind === 'venue' && params.day && params.hour !== undefined ? { day: params.day, hour: Number(params.hour) } : null;
  const [done, setDone] = useState(false);
  const quote = useQuery(() => api.quote({ kind, refId: ref, quantity: Number(qty) || 1 }), [kind, ref, qty]);
  const [paymentId, setPaymentId] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function pay(channel: 'gcash' | 'maya') {
    setBusy(true);
    setMessage(null);
    try {
      const draft = paymentId ? { id: paymentId } : await api.startCheckout({ kind, refId: ref, quantity: Number(qty) || 1, slot });
      setPaymentId(draft.id);
      const result = await api.payDemo(draft.id, channel);
      setDone(true);
      setMessage(
        result.duplicate
          ? 'This payment was already confirmed. Nothing was charged again.'
          : `Simulated ${channel === 'gcash' ? 'GCash' : 'Maya'} checkout. No real charge. Status: paid.`,
      );
    } catch (reason) {
      setMessage(reason instanceof Error ? reason.message : 'Checkout failed.');
    } finally {
      setBusy(false);
    }
  }

  const row = quote.data;
  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>Checkout</Text>
        <View style={styles.banner}>
          <Text style={styles.bannerText}>
            {mode === 'demo'
              ? 'Simulated checkout. No real charge and no card or wallet is contacted.'
              : 'Live checkout uses the server function. Secrets stay off this device.'}
          </Text>
        </View>
        {kind === 'session' || kind === 'ticket' ? (
          <Select label="Quantity" value={qty} options={['1', '2', '3', '4', '5'].map((item) => ({ value: item, label: item }))} onValue={setQty} />
        ) : null}
        {kind === 'venue' ? (
          <View style={styles.slot}>
            <Text style={styles.label}>{slot ? `${dayLabel(slot.day, courtToday(new Date()))} · starts ${hourLabel(slot.hour)}` : 'No time picked yet'}</Text>
            <Text style={styles.note}>
              {slot ? `${qty} ${(row?.label ?? '').includes('/ hour') ? (qty === '1' ? 'hour' : 'hours') : (qty === '1' ? 'person' : 'people')}. The time is held for you once the payment is confirmed.` : 'Go back to the court page and pick a day and a start time.'}
            </Text>
          </View>
        ) : null}
        <QueryStatus queries={[quote]} label="Getting the price" />
        {row ? (
          <>
            <Text style={styles.label}>{row.label}</Text>
            <Text style={styles.line}>Price {formatPrice(row.subtotal)}</Text>
            <Text style={styles.line}>MOVA fee {formatPrice(row.fee)}</Text>
            <Text style={styles.total}>Total {formatPrice(row.total)}</Text>
          </>
        ) : null}
        <Text style={styles.note}>
          The fee is 7% of a paid session, venue hour, or ticket, rounded to the nearest peso. MOVA Plus and shop orders are MOVA’s own price, so the fee line is zero. Organizers are paid the price, not the fee.
        </Text>
        {done ? null : (
          <>
            <Button label={busy ? 'Working…' : 'Pay with GCash'} disabled={busy || !row || Boolean(quote.error) || (kind === 'venue' && !slot)} onPress={() => void pay('gcash')} />
            <Button label="Pay with Maya" tone="ghost" disabled={busy || !row || Boolean(quote.error) || (kind === 'venue' && !slot)} onPress={() => void pay('maya')} />
          </>
        )}
        {message ? <Text accessibilityRole="text" style={styles.message}>{message}</Text> : null}
        {done && kind === 'venue' ? <Button label="See my bookings" onPress={() => router.replace('/(main)/(tabs)/courts')} /> : null}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 10, paddingBottom: 40 },
  title: { ...heading(34) },
  banner: { backgroundColor: colors.lime, borderRadius: 14, padding: 12 },
  bannerText: { ...text(14, '700', colors.limeInk), lineHeight: 20 },
  label: { ...text(16, '700') },
  slot: { backgroundColor: colors.bgSunken, borderRadius: 14, padding: 12, gap: 4 },
  line: { ...text(16) },
  total: { ...heading(28) },
  note: { ...text(13, '500', colors.muted), lineHeight: 18 },
  message: { ...text(14, '700', colors.link) },
});

export default paidOnly(Checkout);
