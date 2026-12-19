import { PAID_FEATURES } from '../src/domain/features';
import { Link, router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text } from 'react-native';
import type { AccountType, City } from '../src/domain/types';
import { useApp } from '../src/state/AppContext';
import { Button, CitySwitch, Field, Screen, Select, Wordmark } from '../src/ui/components';
import { colors, text } from '../src/ui/theme';

export default function SignUp() {
  const { api, refresh } = useApp();
  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [city, setCity] = useState<City>('davao');
  const [accountType, setAccountType] = useState<AccountType>('player');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        <Wordmark />
        <Text style={styles.lead}>Use the email you actually check. Pick your home city in the Davao Region, then create your account.</Text>
        {PAID_FEATURES ? (
          <Select
            label="Account type"
            value={accountType}
            options={[
              { value: 'player', label: 'Player — join events, groups, and book courts' },
              { value: 'court_owner', label: 'Court owner — list courts and manage bookings' },
            ]}
            onValue={(next) => setAccountType(next as AccountType)}
          />
        ) : null}
        {accountType === 'court_owner' ? (
          <Text style={styles.hint}>A court owner account gets a dashboard for bookings and open hours. The account type cannot be changed later.</Text>
        ) : null}
        <Field label={accountType === 'court_owner' ? 'Your name or business name' : 'Name'} value={displayName} onChangeText={setDisplayName} />
        <Field label="Username" autoCapitalize="none" value={username} onChangeText={setUsername} />
        <Field label="Email" autoCapitalize="none" keyboardType="email-address" value={email} onChangeText={setEmail} />
        <Field label="Password" secureTextEntry value={password} onChangeText={setPassword} />
        <Text style={styles.label}>Home city</Text>
        <CitySwitch city={city} onChange={setCity} />
        {error ? (
          <Text accessibilityRole="alert" style={styles.error}>
            {error}
          </Text>
        ) : null}
        <Button
          label={busy ? 'Creating…' : 'Create account'}
          disabled={busy}
          onPress={() => {
            setBusy(true);
            setError(null);
            void api
              .signUp({ displayName, username, email, password, city, accountType })
              .then(() => refresh())
              .then(() => router.replace(accountType === 'court_owner' ? '/(main)/owner' : '/'))
              .catch((reason: unknown) => setError(reason instanceof Error ? reason.message : 'Could not create the account.'))
              .finally(() => setBusy(false));
          }}
        />
        <Text style={styles.hint}>
          By creating an account you agree to the{' '}
          <Link href="/terms" style={styles.inline}>
            Terms of use
          </Link>{' '}
          and the{' '}
          <Link href="/privacy" style={styles.inline}>
            Privacy policy
          </Link>
          .
        </Text>
        <Link href="/sign-in" style={styles.link}>
          I already have an account
        </Link>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hint: { ...text(13, '500', colors.muted), lineHeight: 18, marginTop: -6 },
  content: { padding: 20, gap: 12, paddingBottom: 40 },
  lead: { ...text(15, '400', colors.muted), lineHeight: 22 },
  label: { ...text(13, '600', colors.muted) },
  error: { ...text(14, '600', colors.danger) },
  link: { ...text(15, '700', colors.link) },
  inline: { ...text(13, '700', colors.link) },
});
