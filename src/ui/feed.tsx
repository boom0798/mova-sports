import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SPORT_LABEL } from '../domain/sports';
import { canShareResult } from '../domain/share';
import { formatWhen } from '../domain/time';
import type { Post } from '../domain/types';
import { Avatar, Button } from './components';
import { RemoteImage } from './meetups';
import { colors, text, kicker, lift } from './theme';
import { PressScale } from './motion';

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
  onShare,
}: {
  post: Post;
  viewerId: string | null;
  busy?: boolean;
  onOpen?: () => void;
  onAuthor?: () => void;
  onCommunity?: () => void;
  onCheer?: () => void;
  onJoin?: () => void;
  onShare?: () => void;
}) {
  const cheers = Object.values(post.reactions).reduce((sum, count) => sum + count, 0);
  const mine = post.authorId === viewerId;
  const past = post.inviteAt ? new Date(post.inviteAt).getTime() < Date.now() : false;
  return (
    <View style={styles.card}>
      <View style={styles.head}>
        <Pressable accessibilityRole="button" accessibilityLabel={`${post.author.displayName} profile`} onPress={onAuthor}>
          <Avatar name={post.author.displayName} color={post.author.avatarColor} imageUrl={post.author.avatarUrl} size={40} />
        </Pressable>
        <View style={styles.flex}>
          <Text style={styles.name}>{post.author.displayName}</Text>
          <Text style={styles.meta} numberOfLines={1}>
            {post.communityName ? (
              <Text accessibilityRole="link" style={styles.club} onPress={onCommunity}>
                {post.communityName}
              </Text>
            ) : (
              SPORT_LABEL[post.sport]
            )}
            {' · '}
            {ago(post.createdAt)}
          </Text>
        </View>
        <Text style={styles.sport}>{SPORT_LABEL[post.sport]}</Text>
      </View>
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
            <Text style={styles.inviteKicker}>{past ? 'This meetup has passed' : 'Open invite · anyone can join'}</Text>
            {post.inviteAt ? <Text style={styles.inviteWhen}>{formatWhen(post.inviteAt, 'Asia/Manila')}</Text> : null}
            {post.invitePlace ? <Text style={styles.meta}>{post.invitePlace}</Text> : null}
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
        {mine && onShare && canShareResult(post) ? (
          <PressScale accessibilityRole="button" accessibilityLabel="Share your result as a card" onPress={onShare} style={styles.action}>
            <Ionicons name="share-outline" size={18} color={colors.brand} />
            <Text style={[styles.actionText, styles.actionOn]}>Share</Text>
          </PressScale>
        ) : null}
        {post.communityName && onCommunity ? (
          <Text accessibilityRole="link" style={styles.view} onPress={onCommunity}>
            View club
          </Text>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.bgRaised, borderRadius: 22, borderWidth: 1, borderColor: colors.line, padding: 16, gap: 12, ...lift },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  flex: { flex: 1, gap: 2 },
  name: { ...text(15, '700') },
  meta: { ...text(13, '500', colors.muted), lineHeight: 18 },
  club: { ...text(13, '700', colors.link) },
  sport: { ...text(12, '800', colors.limeInk), backgroundColor: colors.lime, borderRadius: 999, overflow: 'hidden', paddingHorizontal: 8, paddingVertical: 3 },
  body: { ...text(15), lineHeight: 22 },
  stat: { ...text(13, '700', colors.link), marginTop: 6 },
  photo: { width: '100%', height: 210, borderRadius: 16, marginTop: 10 },
  invite: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.panel, borderWidth: 1, borderColor: colors.panelLine, borderRadius: 16, padding: 14 },
  inviteKicker: { ...kicker(colors.brand) },
  inviteWhen: { ...text(15, '700') },
  foot: { flexDirection: 'row', alignItems: 'center', gap: 18 },
  action: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingVertical: 4 },
  actionText: { ...text(13, '700', colors.muted) },
  actionOn: { color: colors.brand },
  view: { ...text(13, '700', colors.link), marginLeft: 'auto' },
});
