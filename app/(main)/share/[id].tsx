import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { Platform, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { canShareResult, shareMessage } from '../../../src/domain/share';
import { useApp } from '../../../src/state/AppContext';
import { useQuery } from '../../../src/state/useQuery';
import { Button, EmptyState, QueryStatus, Screen } from '../../../src/ui/components';
import { PressScale, tapFeedback } from '../../../src/ui/motion';
import { type CardStyle, ResultCard } from '../../../src/ui/share';
import { shareCard } from '../../../src/ui/shareImage';
import { colors, glow, heading, kicker, text } from '../../../src/ui/theme';

const LOOKS: { value: CardStyle; label: string }[] = [
  { value: 'photo', label: 'Photo' },
  { value: 'clean', label: 'Clean' },
];

const DONE: Record<string, string> = {
  shared: 'Shared. Nice work out there.',
  saved: 'Saved the card to your downloads. Post it anywhere.',
  text: 'Shared the words. Your phone could not attach the picture.',
};

export default function ShareResult() {
  const { id, fresh } = useLocalSearchParams<{ id: string; fresh?: string }>();
  const { api, epoch, user } = useApp();
  const post = useQuery(() => api.getPost(id), [id, epoch]);
  const card = useRef<View>(null);
  const { width } = useWindowDimensions();
  const cardWidth = Math.min(width - 32, 420);
  const [look, setLook] = useState<CardStyle>('photo');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const data = post.data;
  const mine = data ? data.authorId === user?.id : false;
  const hasPhoto = Boolean(data?.media[0]?.url);
  const activeLook = hasPhoto ? look : 'clean';

  const share = () => {
    if (!data) return;
    setBusy(true);
    setMessage(null);
    const link = Platform.OS === 'web' && typeof window !== 'undefined' ? `${window.location.origin}/post/${data.id}` : null;
    void shareCard(card, shareMessage(data, link), `mova-${data.sport}-${data.id}.png`)
      .then((outcome) => {
        if (outcome !== 'cancelled') tapFeedback('success');
        setMessage(DONE[outcome] ?? null);
      })
      .catch(() => setMessage('Could not make the picture. Try again.'))
      .finally(() => setBusy(false));
  };

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        <QueryStatus queries={[post]} label="Loading your result" />
        {post.data === null && !post.loading && !post.error ? <EmptyState title="Post unavailable" body="It may have been removed." /> : null}
        {data && !canShareResult(data) ? (
          <EmptyState icon="stats-chart-outline" title="Nothing to put on a card" body="Result cards need a distance or a time. Log an activity with the + button." />
        ) : null}
        {data && canShareResult(data) && !mine ? (
          <EmptyState icon="lock-closed-outline" title="Only the person who logged this can share it" body="Cheer them on from their post instead." />
        ) : null}
        {data && canShareResult(data) && mine ? (
          <>
            <View style={styles.head}>
              <Text style={kicker(colors.brand)}>{fresh ? 'Logged' : 'Your result'}</Text>
              <Text style={styles.title}>{fresh ? 'Nice work. Show it off.' : 'Share your result'}</Text>
            </View>
            <View style={[styles.stage, glow]}>
              <ResultCard ref={card} post={data} look={activeLook} width={cardWidth} />
            </View>
            {hasPhoto ? (
              <View style={styles.looks} accessibilityRole="radiogroup" accessibilityLabel="Card style">
                {LOOKS.map((item) => {
                  const on = look === item.value;
                  return (
                    <PressScale
                      key={item.value}
                      haptic="select"
                      accessibilityRole="radio"
                      accessibilityState={{ selected: on }}
                      onPress={() => setLook(item.value)}
                      style={[styles.look, on && styles.lookOn]}
                    >
                      <Text style={[styles.lookText, on && styles.lookTextOn]}>{item.label}</Text>
                    </PressScale>
                  );
                })}
              </View>
            ) : null}
            <Button label={busy ? 'Making your card…' : 'Share card'} icon="share-outline" disabled={busy} onPress={share} />
            {message ? (
              <Text accessibilityRole="alert" style={styles.message}>
                {message}
              </Text>
            ) : null}
            <Text style={styles.note}>The card says self-logged, because MOVA doesn't time or verify runs.</Text>
            <Button label={fresh ? 'Done' : 'Back to the post'} tone="ghost" onPress={() => (fresh ? router.back() : router.replace(`/(main)/post/${data.id}`))} />
          </>
        ) : null}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, paddingBottom: 60, gap: 16, alignItems: 'stretch' },
  head: { gap: 4 },
  title: { ...heading(32) },
  stage: { alignSelf: 'center', borderRadius: 24 },
  looks: { flexDirection: 'row', alignSelf: 'center', backgroundColor: colors.bgRaised, borderRadius: 999, padding: 4, borderWidth: 1, borderColor: colors.line },
  look: { paddingHorizontal: 20, paddingVertical: 8, borderRadius: 999 },
  lookOn: { backgroundColor: colors.primary },
  lookText: { ...text(14, '700', colors.muted) },
  lookTextOn: { color: colors.primaryInk },
  message: { ...text(14, '600'), backgroundColor: colors.panel, borderColor: colors.panelLine, borderWidth: 1, borderRadius: 12, padding: 12 },
  note: { ...text(12, '500', colors.muted), textAlign: 'center' },
});
