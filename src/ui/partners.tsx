import { useState } from 'react';
import { StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import Svg, { Circle, Line, Text as SvgText } from 'react-native-svg';
import { bandsFor, cityShort, INVITE_ACTION, radarOffset } from '../domain/partners';
import { SPORT_LABEL } from '../domain/sports';
import type { PartnerCard, PartnerPerson } from '../domain/types';
import { SPORT_GLYPH } from './chat';
import { Avatar, Icon } from './components';
import { FadeIn, PressScale } from './motion';
import { SkillChips } from './skill';
import { colors, lift, radius, sans, text } from './theme';

/** A small on/off switch drawn to match the light theme: lime when on. */
export function Toggle({ value, onChange, label, disabled }: { value: boolean; onChange: (next: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <PressScale
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: value, disabled: Boolean(disabled) }}
      haptic="select"
      disabled={disabled}
      onPress={() => onChange(!value)}
      style={[styles.track, value && styles.trackOn]}
      scaleTo={0.94}
    >
      <View style={[styles.knob, value && styles.knobOn]} />
    </PressScale>
  );
}

/** A pill-shaped choice chip. Lime fill with dark text when chosen. */
export function Chip({ label, selected, onPress, icon, disabled }: { label: string; selected: boolean; onPress: () => void; icon?: Parameters<typeof Icon>[0]['name']; disabled?: boolean }) {
  return (
    <PressScale
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected, disabled: Boolean(disabled) }}
      haptic="select"
      disabled={disabled}
      onPress={onPress}
      style={[styles.chip, selected && styles.chipOn, disabled && !selected && styles.chipOff]}
    >
      {icon ? <Icon name={icon} size={14} color={selected ? colors.primaryInk : colors.brand} /> : null}
      <Text style={[styles.chipText, selected && styles.chipTextOn]}>{label}</Text>
    </PressScale>
  );
}

/** "About 3 km · Tagum". Never an area name. */
export function whereLine(person: Pick<PartnerPerson, 'city'>, distanceLabel: string | null): string {
  return distanceLabel ? `${distanceLabel} · ${cityShort(person.city)}` : cityShort(person.city);
}

export interface PartnerActions {
  onInvite: () => void;
  onCancel: () => void;
  onAccept: () => void;
  onDecline: () => void;
  onMessage: () => void;
  onMore: () => void;
  onProfile: () => void;
}

/** One nearby player: who they are, roughly how far, their levels and note, and one main action. */
export function PartnerCardView({ card, busy, actions }: { card: PartnerCard; busy: boolean; actions: PartnerActions }) {
  const first = card.displayName.split(' ')[0] ?? card.displayName;
  return (
    <View style={styles.card}>
      <View style={styles.cardTop}>
        <PressScale accessibilityRole="link" accessibilityLabel={`${card.displayName}, open profile`} onPress={actions.onProfile} haptic="none">
          <Avatar name={card.displayName} color={card.avatarColor} imageUrl={card.avatarUrl} size={52} />
        </PressScale>
        <View style={styles.cardWho}>
          <Text style={styles.name} numberOfLines={1}>{card.displayName}</Text>
          <View style={styles.whereRow}>
            <Icon name="navigate-outline" size={13} color={colors.brand} />
            <Text style={styles.where}>{whereLine(card, card.distanceLabel)}</Text>
          </View>
        </View>
        <PressScale accessibilityRole="button" accessibilityLabel={`More for ${card.displayName}`} haptic="select" onPress={actions.onMore} style={styles.more}>
          <Icon name="ellipsis-horizontal" size={18} color={colors.text} />
        </PressScale>
      </View>
      <View style={styles.sports}>
        {card.sports.map((sport) => (
          <View key={sport} style={styles.sport}>
            <Icon name={SPORT_GLYPH[sport]} size={13} color={colors.limeInk} />
            <Text style={styles.sportText}>{SPORT_LABEL[sport]}</Text>
          </View>
        ))}
      </View>
      <SkillChips skills={card.skills} sports={card.sports} />
      {card.note ? <Text style={styles.note}>“{card.note}”</Text> : null}
      <View style={styles.actions}>
        {card.invite === 'none' ? (
          <ActionButton label={INVITE_ACTION.none} icon="hand-right-outline" tone="lime" disabled={busy} onPress={actions.onInvite} a11y={`Invite ${first} to play`} />
        ) : null}
        {card.invite === 'sent' ? (
          <>
            <ActionButton label={INVITE_ACTION.sent} icon="time-outline" tone="quiet" disabled onPress={() => undefined} a11y={`Invite sent to ${first}`} />
            <ActionButton label="Take back" tone="ghost" disabled={busy} onPress={actions.onCancel} a11y={`Take back your invite to ${first}`} />
          </>
        ) : null}
        {card.invite === 'received' ? (
          <>
            <ActionButton label={INVITE_ACTION.received} icon="checkmark" tone="lime" disabled={busy} onPress={actions.onAccept} a11y={`Accept ${first}'s invite`} />
            <ActionButton label="Decline" tone="ghost" disabled={busy} onPress={actions.onDecline} a11y={`Decline ${first}'s invite`} />
          </>
        ) : null}
        {card.invite === 'matched' ? (
          <ActionButton label={INVITE_ACTION.matched} icon="chatbubble-ellipses-outline" tone="soft" disabled={busy} onPress={actions.onMessage} a11y={`Message ${first}`} />
        ) : null}
        {card.invite === 'declined' ? (
          <View style={styles.passed}>
            <Text style={styles.passedText}>{first} passed for now. You can invite again in a couple of weeks.</Text>
          </View>
        ) : null}
      </View>
    </View>
  );
}

function ActionButton({
  label,
  onPress,
  tone,
  disabled,
  icon,
  a11y,
}: {
  label: string;
  onPress: () => void;
  tone: 'lime' | 'soft' | 'ghost' | 'quiet';
  disabled?: boolean;
  icon?: Parameters<typeof Icon>[0]['name'];
  a11y: string;
}) {
  const ink = tone === 'lime' ? colors.primaryInk : tone === 'soft' ? colors.limeInk : tone === 'quiet' ? colors.muted : colors.text;
  return (
    <PressScale
      accessibilityRole="button"
      accessibilityLabel={a11y}
      accessibilityState={{ disabled: Boolean(disabled) }}
      disabled={disabled && tone !== 'quiet'}
      onPress={onPress}
      style={[styles.action, tone === 'lime' && styles.actionLime, tone === 'soft' && styles.actionSoft, tone === 'ghost' && styles.actionGhost, tone === 'quiet' && styles.actionQuiet]}
    >
      {icon ? <Icon name={icon} size={16} color={ink} /> : null}
      <Text style={[styles.actionText, { color: ink }]}>{label}</Text>
    </PressScale>
  );
}

const DOT = 40;

/**
 * Concentric rings by distance band, the viewer in the middle, and nearby players on their ring.
 * A dot's angle comes from a hash of the two ids, so it never shows a real direction.
 */
export function PartnerRadar({
  cards,
  maxKm,
  me,
  selectedId,
  onSelect,
}: {
  cards: PartnerCard[];
  maxKm: number;
  me: { displayName: string; avatarColor: string; avatarUrl: string | null; id: string };
  selectedId: string | null;
  onSelect: (id: string) => void;
}) {
  const [width, setWidth] = useState(320);
  const size = Math.min(width, 380);
  const center = size / 2;
  const outer = center - DOT / 2 - 4;
  const rings = bandsFor(maxKm);
  // Leave a hole for my own avatar, then share the rest evenly between the rings.
  const hole = 46;
  const ringRadius = (index: number) => hole + ((index + 1) / rings.length) * (outer - hole);

  function onLayout(event: LayoutChangeEvent) {
    const next = Math.round(event.nativeEvent.layout.width);
    if (next > 0 && next !== width) setWidth(next);
  }

  return (
    <View style={styles.radarCard} onLayout={onLayout}>
      <View style={[styles.radar, { width: size, height: size }]}>
        <Svg width={size} height={size} accessibilityElementsHidden importantForAccessibility="no">
          {rings
            .map((_, index) => index)
            .reverse()
            .map((index) => (
              <Circle
                key={`ring-${index}`}
                cx={center}
                cy={center}
                r={ringRadius(index)}
                fill={index === 0 ? colors.lime : index % 2 === 0 ? colors.bg : colors.bgRaised}
                stroke={colors.line}
                strokeWidth={1}
              />
            ))}
          <Line x1={center} y1={center - outer} x2={center} y2={center + outer} stroke={colors.line} strokeWidth={1} strokeDasharray="3 5" />
          <Line x1={center - outer} y1={center} x2={center + outer} y2={center} stroke={colors.line} strokeWidth={1} strokeDasharray="3 5" />
          {rings.map((km, index) => (
            <SvgText key={`label-${km}`} x={center + 6} y={center - ringRadius(index) + 15} fill={colors.muted} fontSize={12} fontWeight="700" fontFamily={sans}>
              {`${km} km`}
            </SvgText>
          ))}
        </Svg>
        <View style={[styles.meDot, { left: center - 24, top: center - 24 }]} accessibilityLabel="You, in the middle">
          <Avatar name={me.displayName} color={me.avatarColor} imageUrl={me.avatarUrl} size={44} />
        </View>
        {cards.map((card, order) => {
          const band = Math.min(card.band, rings.length - 1);
          const inner = band === 0 ? hole : ringRadius(band - 1);
          const r = inner + radarOffset(me.id, card.id) * (ringRadius(band) - inner);
          // Keep a narrow slice straight up free, so the ring labels are never under an avatar.
          const radians = (radarDisplayAngle(card.angle) * Math.PI) / 180;
          const x = center + r * Math.cos(radians) - DOT / 2;
          const y = center + r * Math.sin(radians) - DOT / 2;
          const selected = selectedId === card.id;
          return (
            <FadeIn key={card.id} delay={Math.min(order, 10) * 40} style={[styles.dotWrap, { left: x, top: y }]}>
              <PressScale
                accessibilityRole="button"
                accessibilityLabel={`${card.displayName}, ${card.distanceLabel}${card.invite === 'received' ? ', invited you' : card.invite === 'matched' ? ', your partner' : ''}`}
                accessibilityState={{ selected }}
                haptic="select"
                onPress={() => onSelect(card.id)}
                style={[styles.dot, selected && styles.dotSelected, card.invite === 'received' && styles.dotInvite, card.invite === 'matched' && styles.dotMatched]}
                scaleTo={0.9}
              >
                <Avatar name={card.displayName} color={card.avatarColor} imageUrl={card.avatarUrl} size={DOT - 6} />
              </PressScale>
            </FadeIn>
          );
        })}
      </View>
      <View style={styles.legend}>
        <LegendDot style={styles.dotInvite} label="Invited you" />
        <LegendDot style={styles.dotMatched} label="Partner" />
        <Text style={styles.legendNote}>Rings show rough distance. Spots on a ring are shuffled, not a direction.</Text>
      </View>
    </View>
  );
}

function LegendDot({ style, label }: { style: object; label: string }) {
  return (
    <View style={styles.legendItem}>
      <View style={[styles.legendSwatch, style]} />
      <Text style={styles.legendText}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  track: { width: 52, height: 30, borderRadius: 15, backgroundColor: colors.bgSunken, borderWidth: 1, borderColor: colors.field, padding: 3, justifyContent: 'center' },
  trackOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  knob: { width: 22, height: 22, borderRadius: 11, backgroundColor: colors.bgRaised, ...lift },
  knobOn: { alignSelf: 'flex-end' },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: radius.chip, borderWidth: 1, borderColor: colors.field, backgroundColor: colors.bgRaised, paddingHorizontal: 13, paddingVertical: 8 },
  chipOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipOff: { opacity: 0.45 },
  chipText: { ...text(13, '700', colors.muted) },
  chipTextOn: { color: colors.primaryInk },
  card: { backgroundColor: colors.bgRaised, borderRadius: radius.card, borderWidth: 1, borderColor: colors.line, padding: 16, gap: 10, ...lift },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  cardWho: { flex: 1, gap: 3, minWidth: 0 },
  name: { ...text(17, '800') },
  whereRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  where: { ...text(13, '700', colors.brand) },
  more: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bgRaised, borderWidth: 1, borderColor: colors.line },
  sports: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  sport: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: colors.lime, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  sportText: { ...text(12, '800', colors.limeInk) },
  note: { ...text(14, '400', colors.text), lineHeight: 20 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 2 },
  action: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, borderRadius: 999, paddingHorizontal: 16, minHeight: 42, flexGrow: 1 },
  actionLime: { backgroundColor: colors.primary },
  actionSoft: { backgroundColor: colors.lime, borderWidth: 1, borderColor: colors.lime },
  actionGhost: { borderWidth: 1, borderColor: colors.field, backgroundColor: colors.bgRaised },
  actionQuiet: { backgroundColor: colors.bgSunken },
  actionText: { ...text(14, '800') },
  passed: { flex: 1, backgroundColor: colors.bgSunken, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 10 },
  passedText: { ...text(13, '500', colors.muted), lineHeight: 18 },
  radarCard: { backgroundColor: colors.bgRaised, borderRadius: radius.card, borderWidth: 1, borderColor: colors.line, paddingVertical: 14, alignItems: 'center', gap: 12, ...lift },
  radar: { position: 'relative' },
  meDot: { position: 'absolute', width: 48, height: 48, borderRadius: 24, borderWidth: 2, borderColor: colors.bgRaised, backgroundColor: colors.bgRaised, alignItems: 'center', justifyContent: 'center', ...lift },
  dotWrap: { position: 'absolute', width: DOT, height: DOT },
  dot: { width: DOT, height: DOT, borderRadius: DOT / 2, borderWidth: 3, borderColor: colors.bgRaised, backgroundColor: colors.bgRaised, alignItems: 'center', justifyContent: 'center', ...lift },
  dotSelected: { borderColor: colors.text },
  dotInvite: { borderColor: colors.primary },
  dotMatched: { borderColor: colors.brand },
  legend: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: 12, paddingHorizontal: 16 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendSwatch: { width: 14, height: 14, borderRadius: 7, borderWidth: 3, backgroundColor: colors.bgRaised },
  legendText: { ...text(12, '700', colors.muted) },
  legendNote: { ...text(12, '500', colors.muted), textAlign: 'center', width: '100%' },
});

/** Spreads a 0 to 359 angle over everything but the 40 degrees straight up, where the ring labels sit. */
export function radarDisplayAngle(angle: number): number {
  return (290 + (((angle % 360) + 360) % 360) * (320 / 360)) % 360;
}
