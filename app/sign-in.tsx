import { Link, router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text } from 'react-native';
import { useApp } from '../src/state/AppContext';
import { Button, Field, Screen, Wordmark } from '../src/ui/components';
import { colors, text } from '../src/ui/theme';

export default function SignIn() {
  const { api, refresh } = useApp();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function enter(run: () => Promise<unknown>) {
    setBusy(true);
    setError(null);
    try {
      await run();
      await refresh();
      router.replace('/');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not sign in.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        <Wordmark prominent />
        <Text style={styles.lead}>Find people to run, hike, and play with across the Davao Region. Join a group, show up to an event, or book a court nearby.</Text>
        <Text accessibilityRole="link" style={styles.browse} onPress={() => router.replace('/(main)/(tabs)')}>
          Browse without an account
        </Text>
        <Field label="Email" autoCapitalize="none" keyboardType="email-address" value={email} onChangeText={setEmail} />
        <Field label="Password" secureTextEntry value={password} onChangeText={setPassword} />
        {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
        <Button label={busy ? 'Signing in…' : 'Sign in'} disabled={busy} onPress={() => void enter(() => api.signIn(email, password))} />
        <Link href="/sign-up" style={styles.link}>
          Create an account
        </Link>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: 20, paddingBottom: 48, gap: 14 },
  lead: { ...text(16), lineHeight: 23 },
  browse: { ...text(15, '700', colors.link), paddingVertical: 2 },
  error: { ...text(14, '600', colors.danger) },
  link: { ...text(15, '700', colors.link), paddingVertical: 8 },
});
