import { Ionicons } from '@expo/vector-icons';
import type { ComponentProps, ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SPORT_LABEL } from '../domain/sports';
import type { Post, Sport } from '../domain/types';
import { WaveMark } from './brand';
import { Avatar } from './components';
import { RemoteImage } from './meetups';
import { colors, text } from './theme';

type IconName = ComponentProps<typeof Ionicons>['name'];

export const SPORT_ICON: Record<Sport, IconName> = {
  pickleball: 'tennisball',
  running: 'walk',
  hiking: 'trail-sign',
  basketball: 'basketball',
  zumba: 'musical-notes',
  step_dance: 'musical-notes',
};

/**
 * The top of a feed post: the poster's own cover photo as a banner, with their avatar sitting on its edge.
 * Someone with no cover gets a Strava-orange banner with the wave mark and their sport's icon, so every
 * post still carries weight in the feed. Invites use a taller banner with the date on it.
 */
export function PostCover({ post, tall, onAuthor, children }: { post: Post; tall?: boolean; onAuthor?: () => void; children?: ReactNode }) {
  const cover = post.author.coverUrl ?? null;
  const height = tall ? 176 : 112;
  return (
    <View>
      <View style={[styles.banner, { height }]}>
        {cover ? (
          <RemoteImage url={cover} style={[styles.photo, { height }]} label={`${post.author.displayName}'s cover`} />
        ) : (
          <View style={[styles.fallback, { height }]} accessibilityLabel={`${SPORT_LABEL[post.sport]} banner`}>
            <View style={styles.wave}>
              <WaveMark width={260} color="rgba(17, 19, 17, 0.12)" />
            </View>
            <Ionicons name={SPORT_ICON[post.sport]} size={tall ? 96 : 72} color="rgba(17, 19, 17, 0.16)" style={styles.sportIcon} />
          </View>
        )}
        {cover && children ? <View style={styles.shade} /> : null}
        <View style={[styles.chip, cover ? styles.chipDark : styles.chipInk]}>
          <Text style={[styles.chipText, cover ? null : styles.chipTextInk]}>{SPORT_LABEL[post.sport]}</Text>
        </View>
        {children ? <View style={styles.overlay}>{children}</View> : null}
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel={`${post.author.displayName} profile`} onPress={onAuthor} style={styles.avatar}>
        <Avatar name={post.author.displayName} color={post.author.avatarColor} imageUrl={post.author.avatarUrl} size={56} />
      </Pressable>
    </View>
  );
}

/** True when the overlay text sits on a photo (light text) rather than on the orange fallback (dark text). */
export function onPhoto(post: Post): boolean {
  return Boolean(post.author.coverUrl);
}

const styles = StyleSheet.create({
  banner: {
    overflow: 'hidden',
    borderTopLeftRadius: 21,
    borderTopRightRadius: 21,
    backgroundColor: colors.orange,
  },
  photo: { width: '100%' },
  fallback: { width: '100%', backgroundColor: colors.orange },
  wave: {
    position: 'absolute',
    left: -40,
    bottom: -18,
    transform: [{ rotate: '-8deg' }],
  },
  sportIcon: { position: 'absolute', right: 18, top: 10 },
  shade: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: '70%',
    backgroundColor: colors.scrim,
  },
  chip: {
    position: 'absolute',
    right: 12,
    top: 12,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  chipDark: { backgroundColor: colors.scrim },
  chipInk: { backgroundColor: colors.orangeInk },
  chipText: { ...text(12, '800', colors.onDark) },
  chipTextInk: { color: colors.orange },
  overlay: { position: 'absolute', left: 84, right: 14, bottom: 12 },
  avatar: {
    position: 'absolute',
    left: 14,
    bottom: -28,
    borderRadius: 999,
    borderWidth: 3,
    borderColor: colors.bgRaised,
    backgroundColor: colors.bgRaised,
  },
});
