import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useApp } from '../../../src/state/AppContext';
import { useAuthGate } from '../../../src/state/AuthGate';
import { useQuery } from '../../../src/state/useQuery';
import { FeedCard } from '../../../src/ui/feed';
import { Avatar, Button, EmptyState, ErrorState, Field, LoadingState, Screen } from '../../../src/ui/components';
import { colors, text } from '../../../src/ui/theme';

const REASONS = ['spam', 'harassment', 'safety', 'other'];

export default function PostScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { api, epoch, user } = useApp();
  const { requireAuth } = useAuthGate();
  const post = useQuery(() => api.getPost(id), [id, epoch]);
  const comments = useQuery(() => api.listComments(id), [id, epoch]);
  const joiners = useQuery(() => api.listPostJoiners(id), [id, epoch]);
  const [body, setBody] = useState('');
  const [reason, setReason] = useState('spam');
  const [message, setMessage] = useState<string | null>(null);

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        {post.loading && !post.data ? <LoadingState label="Loading post" /> : null}
        {post.error ? <ErrorState message={post.error} onRetry={post.reload} /> : null}
        {!post.loading && !post.error && !post.data ? <EmptyState title="Post unavailable" body="It may be hidden, removed, or from someone you blocked." /> : null}
        {post.data ? (
          <FeedCard
            post={post.data}
            viewerId={user?.id ?? null}
            onAuthor={() => router.push(`/(main)/user/${post.data!.authorId}`)}
            onCommunity={post.data.communityId ? () => router.push(`/(main)/community/${post.data!.communityId}`) : undefined}
            onCheer={() => requireAuth(() => void api.react(post.data!.id, 'heart').then(() => post.reload()))}
            onJoin={(confirmPhp) =>
              requireAuth(() => {
                setMessage(null);
                void api
                  .toggleJoinPost(post.data!.id, confirmPhp)
                  .then((joined) => {
                    post.reload();
                    joiners.reload();
                    setMessage(
                      joined
                        ? confirmPhp
                          ? 'Your spot is secured. The host has been told you are coming.'
                          : 'You are in. The host has been told you are coming.'
                        : 'You left this invite.',
                    );
                  })
                  .catch((reason: unknown) => setMessage(reason instanceof Error ? reason.message : 'Could not join.'));
              })
            }
          />
        ) : null}
        {message ? <Text accessibilityRole="text" style={styles.message}>{message}</Text> : null}
        {post.data?.kind === 'invite' ? (
          <View style={styles.joiners}>
            <Text style={styles.heading}>Who is joining</Text>
            {(joiners.data ?? []).length === 0 ? <Text style={styles.body}>Nobody yet. Be the first.</Text> : null}
            {(joiners.data ?? []).map((person) => (
              <View key={person.id} style={styles.comment}>
                <Avatar name={person.displayName} color={person.avatarColor} imageUrl={person.avatarUrl} size={32} />
                <Text style={styles.name} onPress={() => router.push(`/(main)/user/${person.id}`)}>{person.displayName}</Text>
              </View>
            ))}
          </View>
        ) : null}
        <Text style={styles.heading}>Comments</Text>
        {comments.loading && !comments.data ? <LoadingState label="Loading comments" /> : null}
        {comments.error ? <ErrorState message={comments.error} onRetry={comments.reload} /> : null}
        {comments.data?.map((comment) => (
          <View key={comment.id} style={styles.comment}>
            <Avatar name={comment.author.displayName} color={comment.author.avatarColor} size={32} />
            <View style={styles.flex}>
              <Text style={styles.name}>{comment.author.displayName}</Text>
              <Text style={styles.body}>{comment.body}</Text>
            </View>
          </View>
        ))}
        <Field label="Add a comment" value={body} onChangeText={setBody} />
        <Button
          label="Comment"
          onPress={() =>
            requireAuth(() => {
              void api
                .comment(id, body)
                .then(() => {
                  setBody('');
                  comments.reload();
                  post.reload();
                })
                .catch((reason: unknown) => setMessage(reason instanceof Error ? reason.message : 'Could not comment.'));
            })
          }
        />
        {post.data && post.data.authorId !== user?.id ? (
          <View style={styles.report}>
            <Text style={styles.heading}>Report</Text>
            <View style={styles.row}>
              {REASONS.map((item) => (
                <Button key={item} label={item} tone={reason === item ? 'lime' : 'ghost'} onPress={() => setReason(item)} />
              ))}
            </View>
            <Button
              label="Send report"
              tone="ghost"
              onPress={() =>
                requireAuth(() => {
                  void api
                    .report({ targetType: 'post', targetId: id, reason, details: '' })
                    .then(() => setMessage('Report sent. A moderator can review it.'))
                    .catch((error: unknown) => setMessage(error instanceof Error ? error.message : 'Could not report.'));
                })
              }
            />
            <Button label="View player" tone="ghost" onPress={() => router.push(`/(main)/user/${post.data!.authorId}`)} />
          </View>
        ) : null}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  joiners: { gap: 8 },
  content: { padding: 16, gap: 12, paddingBottom: 40 },
  heading: { ...text(16, '700') },
  comment: { flexDirection: 'row', gap: 8 },
  flex: { flex: 1, gap: 2 },
  name: { ...text(13, '700') },
  body: { ...text(14), lineHeight: 20 },
  report: { gap: 8, marginTop: 8 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  message: { ...text(14, '600', colors.link) },
});
