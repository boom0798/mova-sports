import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { CITY_LABEL, SPORT_LABEL } from '../domain/sports';
import { formatWhen } from '../domain/time';
import type { EventItem, Post, ReactionKind } from '../domain/types';
import { Avatar, Card, Pill } from './components';
import { FramedPhoto } from './framedPhoto';
import { colors, text } from './theme';

function ago(iso: string): string {
  const minutes = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 36) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  return `${days}d ago`;
}

const REACTIONS: { kind: ReactionKind; label: string }[] = [
  { kind: 'cheer', label: 'Cheer' },
  { kind: 'hype', label: 'Hype' },
  { kind: 'respect', label: 'Respect' },
];

export function PostCard({
  post,
  onPress,
  onReact,
}: {
  post: Post;
  onPress?: () => void;
  onReact?: (kind: ReactionKind) => void;
}) {
  return (
    <Card onPress={onPress} label={`Post by ${post.author.displayName}`}>
      <View style={styles.row}>
        <Avatar name={post.author.displayName} color={post.author.avatarColor} />
        <View style={styles.flex}>
          <Text style={styles.name}>{post.author.displayName}</Text>
          <Text style={styles.meta}>
            @{post.author.username} · {CITY_LABEL[post.city]} · {ago(post.createdAt)}
          </Text>
        </View>
        <Pill label={SPORT_LABEL[post.sport]} />
      </View>
      {post.moderationStatus === 'hidden' ? <Pill label="Hidden" tone="warn" /> : null}
      <Text style={styles.body}>{post.body}</Text>
      {post.media[0]?.url ? (
        <FramedPhoto url={post.media[0].url} framing={post.media[0].framing} style={styles.photo} label="Post photo" />
      ) : (
        <View style={styles.band} accessibilityLabel={`${SPORT_LABEL[post.sport]} post`} />
      )}
      <View style={styles.reactions}>
        {REACTIONS.map((reaction) => {
          const selected = post.myReaction === reaction.kind;
          return (
            <Pressable
              key={reaction.kind}
              accessibilityRole="button"
              accessibilityLabel={`${reaction.label}, ${post.reactions[reaction.kind]}`}
              accessibilityState={{ selected }}
              onPress={() => onReact?.(reaction.kind)}
              style={[styles.reaction, selected && styles.reactionOn]}
            >
              <Text style={[styles.reactionText, selected && styles.reactionTextOn]}>
                {reaction.label} {post.reactions[reaction.kind]}
              </Text>
            </Pressable>
          );
        })}
        <Text style={styles.meta}>{post.commentCount} comments</Text>
      </View>
    </Card>
  );
}

export function EventCard({ event, onPress }: { event: EventItem; onPress: () => void }) {
  const spots = Math.max(event.capacity - event.goingCount, 0);
  const status = event.myStatus === 'going' ? 'You are going' : event.myStatus === 'waitlist' ? 'You are waitlisted' : spots === 0 ? 'Full · waitlist open' : `${spots} spots`;
  return (
    <Card onPress={onPress} label={event.title}>
      <View style={styles.row}>
        <View style={styles.flex}>
          <Text style={styles.name}>{event.title}</Text>
          <Text style={styles.meta}>{formatWhen(event.startsAt, event.timezone)}</Text>
        </View>
        <Pill label={SPORT_LABEL[event.sport]} />
      </View>
      <Text style={styles.body}>
        {event.locationName} · {CITY_LABEL[event.city]}
      </Text>
      <Text style={styles.meta}>
        {event.goingCount}/{event.capacity} going
        {event.waitlistCount ? ` · ${event.waitlistCount} waiting` : ''} · {status}
      </Text>
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  flex: { flex: 1, gap: 2 },
  name: { ...text(16, '700') },
  meta: { ...text(12, '500', colors.muted) },
  body: { ...text(15), lineHeight: 22 },
  band: { height: 8, borderRadius: 99, backgroundColor: colors.lime },
  photo: { width: '100%', height: 180, borderRadius: 12, backgroundColor: colors.bg },
  reactions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' },
  reaction: { borderRadius: 999, borderWidth: 1, borderColor: colors.line, paddingHorizontal: 10, paddingVertical: 6 },
  reactionOn: { backgroundColor: colors.lime, borderColor: colors.lime },
  reactionText: { ...text(12, '700', colors.muted) },
  reactionTextOn: { color: colors.limeInk },
});
