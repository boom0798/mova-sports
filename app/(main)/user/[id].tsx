import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { CITY_LABEL, SPORT_LABEL } from '../../../src/domain/sports';
import { useApp } from '../../../src/state/AppContext';
import { useAuthGate } from '../../../src/state/AuthGate';
import { useQuery } from '../../../src/state/useQuery';
import { PostCard } from '../../../src/ui/cards';
import { KudosSummaryCard } from '../../../src/ui/kudos';
import { Avatar, Button, EmptyState, ErrorState, Field, LoadingState, Pill, Screen } from '../../../src/ui/components';
import { colors, text, heading } from '../../../src/ui/theme';

export default function UserScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { api, user, epoch } = useApp();
  const { requireAuth } = useAuthGate();
  const profile = useQuery(() => api.getProfile(id), [id, epoch]);
  const posts = useQuery(() => api.listPostsByAuthor(id), [id, epoch]);
  const following = useQuery(() => api.isFollowing(id), [id, epoch, user?.id]);
  const counts = useQuery(() => api.followerCount(id), [id, epoch]);
  const kudos = useQuery(() => api.kudosSummary(id), [id, epoch]);
  const [note, setNote] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const person = profile.data;
  const mine = person?.id === user?.id;

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        {profile.loading && !person ? <LoadingState label="Loading player" /> : null}
        {profile.error ? <ErrorState message={profile.error} onRetry={profile.reload} /> : null}
        {!profile.loading && !person ? (
          <EmptyState title="Profile is private or gone" body="They may have a private profile, a block in place, or a deleted account." />
        ) : null}
        {person ? (
          <>
            <View style={styles.header}>
              <Avatar name={person.displayName} color={person.avatarColor} size={64} />
              <View style={styles.flex}>
                <Text style={styles.name}>{person.displayName}</Text>
                <Text style={styles.meta}>@{person.username}</Text>
                <View style={styles.row}>
                  {person.showCity ? <Pill label={CITY_LABEL[person.city]} tone="muted" /> : null}
                </View>
              </View>
            </View>
            <Text style={styles.body}>{person.bio}</Text>
            {kudos.data ? <KudosSummaryCard summary={kudos.data} /> : null}
            <Text style={styles.meta}>
              {counts.data?.followers ?? 0} followers · {counts.data?.following ?? 0} following
            </Text>
            <Text style={styles.meta}>{person.sports.map((sport) => SPORT_LABEL[sport]).join(' · ')}</Text>
            {mine ? null : (
              <View style={styles.row}>
                <Button
                  label={following.data ? 'Unfollow' : 'Follow'}
                  onPress={() =>
                    requireAuth(() => {
                      const run = following.data ? api.unfollow(person.id) : api.follow(person.id);
                      void run
                        .then(() => {
                          following.reload();
                          counts.reload();
                        })
                        .catch((error: unknown) => setMessage(error instanceof Error ? error.message : 'Could not update follow.'));
                    })
                  }
                />
                <Button
                  label="Block"
                  tone="danger"
                  onPress={() =>
                    requireAuth(() => {
                      void api
                        .block(person.id)
                        .then(() => setMessage('Blocked. Their posts leave your feed.'))
                        .catch((error: unknown) => setMessage(error instanceof Error ? error.message : 'Could not block.'));
                    })
                  }
                />
                <Button
                  label="Report"
                  tone="ghost"
                  onPress={() =>
                    requireAuth(() => {
                      void api
                        .report({ targetType: 'profile', targetId: person.id, reason: 'other', details: '' })
                        .then(() => setMessage('Report sent.'));
                    })
                  }
                />
              </View>
            )}
            {mine || !person.allowMessages ? null : (
              <>
                <Field label="Send a note" value={note} onChangeText={setNote} />
                <Button
                  label="Send note"
                  tone="ghost"
                  onPress={() =>
                    requireAuth(() => {
                      void api
                        .sendNote(person.id, note)
                        .then(() => {
                          setNote('');
                          setMessage('Note sent.');
                        })
                        .catch((error: unknown) => setMessage(error instanceof Error ? error.message : 'Could not send.'));
                    })
                  }
                />
              </>
            )}
            {message ? <Text style={styles.message}>{message}</Text> : null}
            <View style={styles.list}>
              {posts.data?.map((post) => (
                <PostCard key={post.id} post={post} />
              ))}
            </View>
          </>
        ) : null}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 10, paddingBottom: 40 },
  header: { flexDirection: 'row', gap: 12 },
  flex: { flex: 1, gap: 4 },
  name: { ...heading(30) },
  meta: { ...text(13, '500', colors.muted) },
  body: { ...text(15), lineHeight: 22 },
  row: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  message: { ...text(14, '600', colors.link) },
  list: { gap: 12, marginTop: 8 },
});
