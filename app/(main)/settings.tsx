import { copyrightLine } from '../../src/legal/content';
import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SPORTS, type City, type Sport, type Visibility } from '../../src/domain/types';
import { SPORT_LABEL } from '../../src/domain/sports';
import { useApp } from '../../src/state/AppContext';
import { useQuery } from '../../src/state/useQuery';
import { Button, CitySwitch, Field, QueryStatus, Screen, SportChips } from '../../src/ui/components';
import { colors, text } from '../../src/ui/theme';

export default function Settings() {
  const { api, user, refresh } = useApp();
  const blocks = useQuery(() => api.listBlocks(), [user?.id]);
  const [displayName, setDisplayName] = useState(user?.displayName ?? '');
  const [bio, setBio] = useState(user?.bio ?? '');
  const [city, setCity] = useState<City>(user?.city ?? 'tagum');
  const [sports, setSports] = useState<Sport[]>(user?.sports ?? []);
  const [visibility, setVisibility] = useState<Visibility>(user?.visibility ?? 'public');
  const [confirm, setConfirm] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (!user) return null;

  function save(patch: Parameters<typeof api.updateProfile>[0]) {
    setBusy(true);
    void api
      .updateProfile(patch)
      .then(() => refresh())
      .then(() => setMessage('Saved.'))
      .catch((error: unknown) => setMessage(error instanceof Error ? error.message : 'Could not save.'))
      .finally(() => setBusy(false));
  }

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.lead}>
          Manage your profile, privacy, and push preferences. Account deletion removes your account, posts, and RSVPs.
        </Text>
        <Field label="Name" value={displayName} onChangeText={setDisplayName} />
        <Field label="Bio" value={bio} onChangeText={setBio} multiline style={styles.area} />
        <Text style={styles.label}>City shown on your profile</Text>
        <CitySwitch city={city} onChange={setCity} />
        <Text style={styles.label}>Sports</Text>
        <SportChips
          sport={sports[0] ?? 'pickleball'}
          allowAll={false}
          onChange={(next) => {
            if (next === 'all') return;
            setSports((current) => (current.includes(next) ? current.filter((item) => item !== next) : [...current, next]));
          }}
        />
        <Text style={styles.meta}>{sports.map((sport) => SPORT_LABEL[sport]).join(', ') || 'None selected. Tap a sport to toggle it.'}</Text>
        <Text style={styles.label}>Who can see your profile</Text>
        <View style={styles.row}>
          {(['public', 'members', 'private'] as Visibility[]).map((item) => (
            <Button key={item} label={item} tone={visibility === item ? 'lime' : 'ghost'} onPress={() => setVisibility(item)} />
          ))}
        </View>
        <Button
          label={busy ? 'Saving…' : 'Save profile'}
          disabled={busy}
          onPress={() => save({ displayName, bio, city, sports, visibility })}
        />
        <Button label={user.showCity ? 'Hide city' : 'Show city'} tone="ghost" onPress={() => save({ showCity: !user.showCity })} />
        <Button label={user.allowMessages ? 'Stop notes' : 'Allow notes'} tone="ghost" onPress={() => save({ allowMessages: !user.allowMessages })} />
        <Button
          label={user.pushOptIn ? 'Push is on' : 'Turn on push'}
          tone="ghost"
          onPress={() => save({ pushOptIn: !user.pushOptIn, expoPushToken: user.expoPushToken })}
        />
        <Text style={styles.meta}>
          Opt-in is stored on your profile. A device build can save an Expo push token. The trusted push function sends only when you opted in, and the same key is not sent twice.
        </Text>
        <Button
          label="Send a test notice"
          tone="ghost"
          onPress={() => {
            void api.sendTestNotification().then((decision) => {
              const push = decision.action === 'send' ? 'A device build would send a push.' : `Push skipped (${decision.reason.replace('_', ' ')}).`;
              setMessage(`In-app notice saved. ${push}`);
            }).catch((error: unknown) => setMessage(error instanceof Error ? error.message : 'Test failed.'));
          }}
        />
        <Text style={styles.heading}>Blocked</Text>
        <QueryStatus queries={[blocks]} label="Loading blocked people" />
        {blocks.data && blocks.data.length === 0 ? <Text style={styles.meta}>You have not blocked anyone.</Text> : null}
        {blocks.data?.map((person) => (
          <Button key={person.id} label={`Unblock ${person.displayName}`} tone="ghost" onPress={() => void api.unblock(person.id).then(() => blocks.reload())} />
        ))}
        <Text style={styles.heading}>Delete account</Text>
        <Text style={styles.meta}>Type DELETE to remove your account, posts, and RSVPs. This cannot be undone.</Text>
        <Field label="Type DELETE" autoCapitalize="characters" value={confirm} onChangeText={setConfirm} />
        <Button
          label="Delete my account"
          tone="danger"
          disabled={confirm !== 'DELETE'}
          onPress={() => {
            void api
              .deleteAccount()
              .then(() => refresh())
              .then(() => router.replace('/'))
              .catch((error: unknown) => setMessage(error instanceof Error ? error.message : 'Could not delete the account. Try again.'));
          }}
        />
        <Button label="Sign out" tone="ghost" onPress={() => void api.signOut().then(() => refresh()).then(() => router.replace('/'))} />
        {message ? <Text style={styles.message}>{message}</Text> : null}
        <Text style={styles.heading}>About</Text>
        <View style={styles.row}>
          <Button label="Privacy policy" tone="ghost" onPress={() => router.push('/privacy')} />
          <Button label="Terms of use" tone="ghost" onPress={() => router.push('/terms')} />
        </View>
        <Text style={styles.meta}>{copyrightLine()}</Text>
        <Text style={styles.meta}>Sports available: {SPORTS.map((sport) => SPORT_LABEL[sport]).join(', ')}.</Text>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 10, paddingBottom: 48 },
  lead: { ...text(14, '400', colors.muted), lineHeight: 20 },
  label: { ...text(13, '700', colors.muted) },
  meta: { ...text(13, '500', colors.muted), lineHeight: 18 },
  heading: { ...text(18, '700'), marginTop: 8 },
  row: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  area: { minHeight: 80, textAlignVertical: 'top' },
  message: { ...text(14, '600', colors.link) },
});
