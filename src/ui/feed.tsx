import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { formatWhen } from '../domain/time';
import type { Post } from '../domain/types';
import { Button } from './components';
import { RemoteImage } from './meetups';
import { colors, text, kicker, heading, lift } from './theme';
import { PressScale } from './motion';
import { PostCover, onPhoto } from './postCover';

export function ago(iso: string): string {
  const minutes = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 36) return `${hours}h ago`;
  return `${Math.round(hours / 24)}d ago`;
}

export function FeedCard({
  post,
  viewerId,
  busy,
  onOpen,
  onAuthor,
  onCommunity,
  onCheer,
  onJoin,
}: {
  post: Post;
  viewerId: string | null;
  busy?: boolean;
  onOpen?: () => void;
  onAuthor?: () => void;
  onCommunity?: () => void;
  onCheer?: () => void;
  onJoin?: () => void;
}) {
  const cheers = Object.values(post.reactions).reduce((sum, count) => sum + count, 0);
  const mine = post.authorId === viewerId;
  const past = post.inviteAt ? new Date(post.inviteAt).getTime() < Date.now() : false;
  const invite = post.kind === 'invite';
  const photo = onPhoto(post);
  return (
    <View style={styles.card}>
      <PostCover post={post} tall={invite} onAuthor={onAuthor}>
        {invite ? (
          <View>
            <Text style={[styles.coverKicker, photo ? styles.coverKickerPhoto : null]}>{past ? 'This meetup has passed' : 'Open invite'}</Text>
            {post.inviteAt ? (
              <Text style={[styles.coverWhen, photo ? styles.coverWhenPhoto : null]} numberOfLines={1}>
                {formatWhen(post.inviteAt, 'Asia/Manila')}
              </Text>
            ) : null}
          </View>
        ) : null}
      </PostCover>
      <View style={styles.head}>
        <View style={styles.flex}>
          <Text style={styles.name}>{post.author.displayName}</Text>
          <Text style={styles.meta} numberOfLines={1}>
            {post.communityName ? (
              <Text accessibilityRole="link" style={styles.club} onPress={onCommunity}>
                {post.communityName}
              </Text>
            ) : (
              `@${post.author.username}`
            )}
            {' · '}
            {ago(post.createdAt)}
          </Text>
        </View>
      </View>
      <View style={styles.inner}>
        <Pressable accessibilityRole="button" accessibilityLabel={`Open post by ${post.author.displayName}`} onPress={onOpen} disabled={!onOpen}>
          <Text style={styles.body}>{post.body}</Text>
          {post.kind === 'activity' && (post.distanceKm || post.durationMinutes) ? (
            <Text style={styles.stat}>
              {post.distanceKm ? `${post.distanceKm} km` : ''}
              {post.distanceKm && post.durationMinutes ? ' · ' : ''}
              {post.durationMinutes ? `${post.durationMinutes} min` : ''} · self-logged
            </Text>
          ) : null}
          {post.media[0]?.url ? <RemoteImage url={post.media[0].url} style={styles.photo} label="Post photo" /> : null}
        </Pressable>
        {post.kind === 'invite' ? (
          <View style={styles.invite}>
            <View style={styles.flex}>
              {post.invitePlace ? <Text style={styles.inviteWhen}>{post.invitePlace}</Text> : null}
              <Text style={styles.meta}>
                {post.joinCount === 0 ? 'Be the first to join' : `${post.joinCount} joining`}
                {post.joined ? ' · including you' : ''}
              </Text>
            </View>
            {mine || past ? null : (
              <Button
                label={post.joined ? 'Joined' : 'Join'}
                tone={post.joined ? 'soft' : 'lime'}
                disabled={busy}
                accessibilityLabel={post.joined ? `Leave ${post.author.displayName}'s invite` : `Join ${post.author.displayName}`}
                onPress={() => onJoin?.()}
              />
            )}
          </View>
        ) : null}
        <View style={styles.foot}>
          <PressScale
            accessibilityRole="button"
            accessibilityLabel={`Cheer, ${cheers}`}
            accessibilityState={{ selected: Boolean(post.myReaction) }}
            onPress={onCheer}
            scaleTo={0.8}
            style={styles.action}
          >
            <Ionicons name={post.myReaction ? 'heart' : 'heart-outline'} size={20} color={post.myReaction ? colors.brand : colors.muted} />
            <Text style={[styles.actionText, post.myReaction ? styles.actionOn : null]}>{cheers}</Text>
          </PressScale>
          <Pressable accessibilityRole="button" accessibilityLabel={`Comments, ${post.commentCount}`} onPress={onOpen} style={styles.action}>
            <Ionicons name="chatbubble-outline" size={17} color={colors.muted} />
            <Text style={styles.actionText}>{post.commentCount}</Text>
          </Pressable>
          {post.communityName && onCommunity ? (
            <Text accessibilityRole="link" style={styles.view} onPress={onCommunity}>
              View club
            </Text>
          ) : null}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.bgRaised,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: colors.line,
    ...lift,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingLeft: 84,
    paddingRight: 16,
    paddingTop: 8,
    minHeight: 50,
  },
  inner: { paddingHorizontal: 16, paddingBottom: 16, paddingTop: 10, gap: 12 },
  flex: { flex: 1, gap: 2 },
  name: { ...text(16, '800') },
  meta: { ...text(13, '500', colors.muted), lineHeight: 18 },
  club: { ...text(13, '700', colors.link) },
  coverKicker: { ...kicker(colors.orangeInk) },
  coverKickerPhoto: { color: colors.lime },
  coverWhen: { ...heading(22, colors.orangeInk) },
  coverWhenPhoto: { color: colors.onDark },
  body: { ...text(15), lineHeight: 22 },
  stat: { ...text(13, '700', colors.link), marginTop: 6 },
  photo: { width: '100%', height: 210, borderRadius: 16, marginTop: 10 },
  invite: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.lime,
    borderRadius: 16,
    padding: 14,
  },
  inviteWhen: { ...text(15, '700') },
  foot: { flexDirection: 'row', alignItems: 'center', gap: 18 },
  action: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 4,
  },
  actionText: { ...text(13, '700', colors.muted) },
  actionOn: { color: colors.brand },
  view: { ...text(13, '700', colors.link), marginLeft: 'auto' },
});
