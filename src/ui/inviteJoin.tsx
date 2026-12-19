import { Ionicons } from '@expo/vector-icons';
import type { ComponentProps } from 'react';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { PAID_FEATURES } from '../domain/features';
import { downpaymentSplit } from '../domain/fees';
import { destinationLabel, formatPhp, meetLabel, spots } from '../domain/invites';
import type { Post } from '../domain/types';
import { Button } from './components';
import { colors, heading, kicker, text } from './theme';

type IconName = ComponentProps<typeof Ionicons>['name'];

function detailRows(post: Post): { icon: IconName; label: string; value: string }[] {
  const rows: { icon: IconName; label: string; value: string }[] = [];
  if (post.kind === 'invite') {
    if (post.invitePlace) rows.push({ icon: post.sport === 'hiking' ? 'car-outline' : post.sport === 'running' ? 'flag-outline' : 'location-outline', label: meetLabel(post.sport), value: post.invitePlace });
    const destination = destinationLabel(post.sport);
    if (destination && post.inviteDestination) rows.push({ icon: post.sport === 'hiking' ? 'trail-sign-outline' : 'map-outline', label: destination, value: post.inviteDestination });
  } else if (post.invitePlace) {
    rows.push({ icon: 'location-outline', label: 'Location', value: post.invitePlace });
  }
  return rows;
}

/** The places that matter on a post, set large so nobody has to dig for them: pick-up point, start zone, trail, location. */
export function PostDetails({ post }: { post: Post }) {
  const rows = detailRows(post);
  if (rows.length === 0) return null;
  return (
    <View style={styles.details}>
      {rows.map((row) => (
        <View key={row.label} style={styles.detail} accessible accessibilityLabel={`${row.label}: ${row.value}`}>
          <View style={styles.detailIcon}>
            <Ionicons name={row.icon} size={18} color={colors.orangeInk} />
          </View>
          <View style={styles.flex}>
            <Text style={styles.detailLabel}>{row.label}</Text>
            <Text style={styles.detailValue}>{row.value}</Text>
          </View>
        </View>
      ))}
    </View>
  );
}

/**
 * Spots and joining for an invite post: "15/20 joined" with a bar, the downpayment if the organizer set one,
 * and a confirm step before a player pays to secure a spot. The organizer sees what they collect after MOVA's 10%.
 * Demo only: no money moves.
 */
export function InviteJoin({
  post,
  mine,
  past,
  busy,
  onJoin,
}: {
  post: Post;
  mine: boolean;
  past: boolean;
  busy?: boolean;
  onJoin?: (confirmPhp?: number) => void;
}) {
  const [confirming, setConfirming] = useState<null | 'pay' | 'leave'>(null);
  const count = spots(post.joinCount, post.spotLimit);
  const downpayment = post.downpaymentPhp;
  const split = downpayment ? downpaymentSplit(downpayment) : null;
  const host = post.author.displayName.split(' ')[0] ?? post.author.displayName;
  const fill = count.limit ? Math.min(count.joined / count.limit, 1) : 0;
  // While paid features are hidden, an invite that asks for a downpayment shows its spots but cannot be joined here.
  const waitingOnPayments = Boolean(split) && !PAID_FEATURES && !post.joined;
  const canJoin = !mine && !past && !waitingOnPayments && (post.joined || !count.full);

  function press() {
    if (post.joined) {
      if (split) setConfirming('leave');
      else onJoin?.();
      return;
    }
    if (split) setConfirming('pay');
    else onJoin?.();
  }

  return (
    <View style={styles.box}>
      <View style={styles.top}>
        <View style={styles.flex}>
          {count.limit ? (
            <Text style={styles.count} accessibilityLabel={`${count.joined} of ${count.limit} spots taken`}>
              {Math.min(count.joined, count.limit)}
              <Text style={styles.countOf}>/{count.limit}</Text>
            </Text>
          ) : null}
          <Text style={styles.status}>
            {past
              ? 'This meetup has passed'
              : count.limit
                ? count.full
                  ? 'Full, every spot is taken'
                  : `${count.left} ${count.left === 1 ? 'spot' : 'spots'} left`
                : count.label}
            {post.joined ? (split ? ' · your spot is secured' : ' · including you') : ''}
          </Text>
        </View>
        {canJoin && !confirming ? (
          <Button
            label={post.joined ? (split ? 'Spot secured' : 'Joined') : split ? `Join · ${formatPhp(split.downpayment)}` : 'Join'}
            tone={post.joined ? 'soft' : 'dark'}
            disabled={busy}
            accessibilityLabel={post.joined ? `Leave ${post.author.displayName}'s invite` : `Join ${post.author.displayName}`}
            onPress={press}
          />
        ) : null}
        {!mine && !past && !post.joined && count.full ? <Text style={styles.fullTag}>Full</Text> : null}
      </View>
      {count.limit ? (
        <View style={styles.track} accessibilityElementsHidden importantForAccessibility="no">
          <View style={[styles.fill, { width: `${Math.round(fill * 100)}%` }]} />
        </View>
      ) : null}
      {split && !mine ? (
        <View style={styles.payRow}>
          <Ionicons name="shield-checkmark" size={16} color={colors.limeInk} />
          <Text style={styles.payText}>
            {waitingOnPayments ? 'Joining with a downpayment opens soon in MOVA' : `${formatPhp(split.downpayment)} downpayment secures your spot`}
          </Text>
        </View>
      ) : null}
      {split && mine ? (
        <View style={styles.owner}>
          <Text style={styles.ownerKicker}>Your downpayments</Text>
          <Text style={styles.ownerText}>
            Each player pays {formatPhp(split.downpayment)}. You get {formatPhp(split.organizerGets)} and MOVA keeps {formatPhp(split.commission)} (10%).
          </Text>
          <Text style={styles.ownerTotal}>
            {formatPhp(split.downpayment * count.joined)} paid in so far · {formatPhp(split.organizerGets * count.joined)} to you
          </Text>
        </View>
      ) : null}
      {confirming === 'pay' && split ? (
        <View style={styles.confirm} accessibilityRole="alert">
          <Text style={styles.confirmTitle}>Secure your spot for {formatPhp(split.downpayment)}</Text>
          <Text style={styles.confirmText}>
            This is a downpayment to {host}. MOVA keeps 10% ({formatPhp(split.commission)}) and {host} gets {formatPhp(split.organizerGets)}. Demo only, no money moves.
          </Text>
          <View style={styles.confirmRow}>
            <Button
              label={`Pay ${formatPhp(split.downpayment)} and join`}
              tone="dark"
              disabled={busy}
              onPress={() => {
                setConfirming(null);
                onJoin?.(split.downpayment);
              }}
            />
            <Button label="Cancel" tone="ghost" onPress={() => setConfirming(null)} />
          </View>
        </View>
      ) : null}
      {confirming === 'leave' && split ? (
        <View style={styles.confirm} accessibilityRole="alert">
          <Text style={styles.confirmTitle}>Give up your spot?</Text>
          <Text style={styles.confirmText}>Someone else can take it. In this demo your {formatPhp(split.downpayment)} comes back.</Text>
          <View style={styles.confirmRow}>
            <Button
              label="Give up my spot"
              tone="dark"
              disabled={busy}
              onPress={() => {
                setConfirming(null);
                onJoin?.();
              }}
            />
            <Button label="Keep it" tone="ghost" onPress={() => setConfirming(null)} />
          </View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, gap: 2 },
  details: { backgroundColor: colors.orangeSoft, borderWidth: 1, borderColor: colors.orangeLine, borderRadius: 16, padding: 12, gap: 10 },
  detail: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  detailIcon: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.orange, alignItems: 'center', justifyContent: 'center' },
  detailLabel: { ...kicker(colors.orangeText) },
  detailValue: { ...text(15, '800'), lineHeight: 20 },
  box: { backgroundColor: colors.lime, borderRadius: 16, padding: 14, gap: 10 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  count: { ...heading(34, colors.limeInk), lineHeight: 38 },
  countOf: { ...heading(22, colors.limeInk) },
  status: { ...text(14, '700', colors.limeInk) },
  fullTag: { ...text(13, '800', colors.onDark), backgroundColor: colors.panel, borderRadius: 999, overflow: 'hidden', paddingHorizontal: 12, paddingVertical: 6 },
  track: { height: 8, borderRadius: 4, backgroundColor: 'rgba(17, 19, 17, 0.14)', overflow: 'hidden' },
  fill: { height: 8, borderRadius: 4, backgroundColor: colors.limeInk },
  payRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  payText: { ...text(13, '700', colors.limeInk) },
  owner: { backgroundColor: 'rgba(255, 255, 255, 0.55)', borderRadius: 12, padding: 10, gap: 3 },
  ownerKicker: { ...kicker(colors.limeInk) },
  ownerText: { ...text(13, '600', colors.limeInk), lineHeight: 18 },
  ownerTotal: { ...text(14, '800', colors.limeInk) },
  confirm: { backgroundColor: colors.bgRaised, borderRadius: 12, padding: 12, gap: 8 },
  confirmTitle: { ...text(15, '800') },
  confirmText: { ...text(13, '500', colors.muted), lineHeight: 19 },
  confirmRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
});
