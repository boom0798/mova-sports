import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text } from 'react-native';
import type { City, Sport } from '../../../src/domain/types';
import { useApp } from '../../../src/state/AppContext';
import { Button, CitySwitch, Field, Screen, SportChips } from '../../../src/ui/components';
import { colors, text } from '../../../src/ui/theme';

export default function NewCommunity() {
  const { api, city: selectedCity } = useApp();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [city, setCity] = useState<City>(selectedCity);
  const [sport, setSport] = useState<Sport>('pickleball');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.lead}>You will be the owner. Owners can name moderators and review reports for this club.</Text>
        <Field label="Name" value={name} onChangeText={setName} />
        <Field label="What do you do together?" value={description} onChangeText={setDescription} multiline style={styles.area} />
        <CitySwitch city={city} onChange={setCity} />
        <SportChips sport={sport} allowAll={false} onChange={(next) => { if (next !== 'all') setSport(next); }} />
        {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
        <Button
          label={busy ? 'Creating…' : 'Create community'}
          disabled={busy}
          onPress={() => {
            setBusy(true);
            void api
              .createCommunity({ name, description, city, sport })
              .then((community) => router.replace(`/(main)/community/${community.id}`))
              .catch((reason: unknown) => setError(reason instanceof Error ? reason.message : 'Could not create it.'))
              .finally(() => setBusy(false));
          }}
        />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 12 },
  lead: { ...text(14, '400', colors.muted), lineHeight: 20 },
  area: { minHeight: 90, textAlignVertical: 'top' },
  error: { ...text(14, '600', colors.danger) },
});
