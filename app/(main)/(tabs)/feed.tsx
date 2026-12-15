import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { canShareResult } from '../../../src/domain/share';
import type { ReactionKind } from '../../../src/domain/types';
import { useApp } from '../../../src/state/AppContext';
import { useAuthGate } from '../../../src/state/AuthGate';
import { useQuery } from '../../../src/state/useQuery';
import { Avatar, EmptyState, Icon, QueryStatus, Screen } from '../../../src/ui/components';
import { PressScale } from '../../../src/ui/motion';
import { RemoteImage } from '../../../src/ui/meetups';
import { colors, text, heading } from '../../../src/ui/theme';

const REACTIONS: { kind: ReactionKind; label: string }[] = [
  { kind: 'heart', label: 'Heart' },
  { kind: 'clap', label: 'Clap' },
  { kind: 'trophy', label: 'Trophy' },
];

export default function Feed() {
  const { api, epoch, user } = useApp();
  const { requireAuth } = useAuthGate();
  const posts = useQuery(() => api.listPosts({ city: 'all', sport: 'all', followingOnly: false }), [epoch, user?.id]);
  const activity = (posts.data ?? []).filter((post) => post.kind === 'activity');
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState<string | null>(null);
  const failed = (what: string) => () => setNotice(`Your ${what} didn't go through. Try again.`);

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>Feed</Text>
        <Text style={styles.lead}>Runs and hikes people logged. A pin shows only when they typed a place. MOVA does not draw a route from GPS.</Text>
        <QueryStatus queries={[posts]} label="Loading activity" />
        {notice ? (
          <Text accessibilityRole="alert" style={styles.notice} onPress={() => setNotice(null)}>
            {notice}
          </Text>
        ) : null}
        {posts.data && !posts.error && activity.length === 0 ? (
          <EmptyState title="No activity posts yet" body="Log one with the + button and choose Activity." />
        ) : null}
        {activity.map((post) => (
          <View key={post.id} style={styles.card}>
            <View style={styles.row}>
              <Avatar name={post.author.displayName} color={post.author.avatarColor} imageUrl={null} />
              <View style={styles.flex}>
                <Text style={styles.name}>{post.author.displayName}</Text>
                <Text style={styles.meta}>
                  @{post.author.username} · {post.sport}
                  {post.durationMinutes ? ` · ${post.durationMinutes} min` : ''}
                </Text>
              </View>
            </View>
            <View style={styles.hero}>
              <RemoteImage url={post.media[0]?.url ?? null} style={styles.photo} label="Activity photo" />
              {post.distanceKm != null ? <Text style={styles.distance}>{post.distanceKm.toFixed(2)} km</Text> : null}
              {post.media[1]?.url ? <RemoteImage url={post.media[1].url} style={styles.thumb} label="Another photo" /> : null}
            </View>
            <Text style={styles.body}>{post.body}</Text>
            {post.mapLat != null && post.mapLng != null ? (
              <View style={styles.map}>
                <Text style={styles.mapTitle}>Place they entered</Text>
                <Text style={styles.meta}>
                  {post.mapLat.toFixed(4)}, {post.mapLng.toFixed(4)}
                </Text>
                <Text style={styles.meta}>Not a GPS track and not a drawn route.</Text>
              </View>
            ) : (
              <Text style={styles.meta}>No place pin on this post.</Text>
            )}
            <View style={styles.reactions}>
              {REACTIONS.map((reaction) => {
                const on = post.myReaction === reaction.kind;
                return (
                  <Text
                    key={reaction.kind}
                    accessibilityRole="button"
                    accessibilityLabel={`${reaction.label} ${post.reactions[reaction.kind]}`}
                    style={[styles.react, on && styles.reactOn]}
                    onPress={() => requireAuth(() => void api.react(post.id, reaction.kind).then(() => posts.reload(), failed('reaction')))}
                  >
                    {reaction.label} {post.reactions[reaction.kind]}
                  </Text>
                );
              })}
              {post.authorId === user?.id && canShareResult(post) ? (
                <PressScale
                  accessibilityRole="button"
                  accessibilityLabel="Share your result as a card"
                  onPress={() => router.push(`/(main)/share/${post.id}`)}
                  style={styles.share}
                >
                  <Icon name="share-outline" size={15} color={colors.primaryInk} />
                  <Text style={styles.shareText}>Share</Text>
                </PressScale>
              ) : null}
            </View>
            <TextInput
              accessibilityLabel={`Comment on ${post.author.displayName}'s activity`}
              placeholder="Comment"
              placeholderTextColor={colors.muted}
              value={drafts[post.id] ?? ''}
              onChangeText={(value) => setDrafts((current) => ({ ...current, [post.id]: value }))}
              style={styles.comment}
              onSubmitEditing={() => {
                const body = (drafts[post.id] ?? '').trim();
                if (!body) return;
                requireAuth(() => {
                  void api.comment(post.id, body).then(() => {
                    setDrafts((current) => ({ ...current, [post.id]: '' }));
                    posts.reload();
                  }, failed('comment'));
                });
              }}
            />
            <Text style={styles.meta} onPress={() => router.push(`/(main)/post/${post.id}`)}>
              {post.commentCount} comments
            </Text>
          </View>
        ))}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, paddingBottom: 120, gap: 12 },
  title: { ...heading(34) },
  lead: { ...text(14, '500', colors.muted), lineHeight: 20 },
  card: { backgroundColor: colors.bgRaised, borderRadius: 22, borderWidth: 1, borderColor: colors.line, padding: 12, gap: 8 },
  row: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  flex: { flex: 1 },
  name: { ...text(16, '700') },
  meta: { ...text(12, '500', colors.muted) },
  hero: { borderRadius: 16, overflow: 'hidden', minHeight: 140, backgroundColor: colors.bgSunken, justifyContent: 'flex-end' },
  photo: { width: '100%', height: 180 },
  thumb: { position: 'absolute', right: 8, bottom: 8, width: 72, height: 72, borderRadius: 12 },
  distance: { position: 'absolute', left: 12, bottom: 12, ...heading(44, colors.onDark) },
  body: { ...text(15), lineHeight: 21 },
  map: { backgroundColor: colors.bgSunken, borderRadius: 14, padding: 12, gap: 4 },
  mapTitle: { ...text(14, '700') },
  reactions: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  share: { flexDirection: 'row', alignItems: 'center', gap: 5, marginLeft: 'auto', backgroundColor: colors.primary, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 7 },
  shareText: { ...text(13, '800', colors.primaryInk) },
  react: { ...text(13, '700', colors.muted), borderWidth: 1, borderColor: colors.line, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 6 },
  reactOn: { backgroundColor: colors.lime, color: colors.limeInk, borderColor: colors.lime },
  notice: { ...text(14, '600', colors.text), backgroundColor: colors.warnBg, borderRadius: 12, padding: 12 },
  comment: { ...text(14), borderWidth: 1, borderColor: colors.line, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, backgroundColor: colors.bg },
});
