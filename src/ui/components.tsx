import { type ReactNode } from 'react';
import { createElement, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type PressableProps,
  type TextInputProps,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { queryError, queryView } from '../domain/queryView';
import { CITY_LABEL, REGION_LABEL, SPORT_LABEL } from '../domain/sports';
import { resolveImage } from './images';
import { CITIES, SPORTS, type City, type Sport } from '../domain/types';
import { BrandLockup } from './brand';
import { FadeIn, PressScale, Skeleton } from './motion';
import { colors, frame, glow, heading, kicker, lift, radius, sans, text } from './theme';

type IconName = keyof typeof Ionicons.glyphMap;

/** MOVA uses one icon family everywhere: Ionicons, outline when idle, filled when on. */
export function Icon({ name, size = 18, color = colors.text }: { name: IconName; size?: number; color?: string }) {
  return <Ionicons name={name} size={size} color={color} />;
}

export function Screen({ children }: { children: ReactNode }) {
  return (
    <View style={styles.screen}>
      <FadeIn style={frame}>{children}</FadeIn>
    </View>
  );
}

export function Wordmark({ prominent = false }: { prominent?: boolean }) {
  return (
    <View style={prominent ? styles.lockupProminent : styles.lockup}>
      <BrandLockup size={prominent ? 'large' : 'small'} />
      {prominent ? <Text style={styles.tagProminent}>Move. Meet. Belong.</Text> : null}
    </View>
  );
}

export function Select({
  label,
  value,
  options,
  onValue,
}: {
  label: string;
  value: string;
  options: { value: string; label: string }[];
  onValue: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const current = options.find((option) => option.value === value)?.label ?? 'Choose';
  if (Platform.OS === 'web') {
    return (
      <View style={styles.field}>
        {label ? <Text style={styles.fieldLabel}>{label}</Text> : null}
        {createElement(
          'select',
          {
            'aria-label': label,
            value,
            onChange: (event: { target: { value: string } }) => onValue(event.target.value),
            style: {
              width: '100%',
              background: colors.bgRaised,
              color: colors.text,
              colorScheme: 'dark',
              border: `1px solid ${colors.field}`,
              borderRadius: radius.field,
              padding: 12,
              fontSize: 16,
              fontFamily: sans,
              fontWeight: 500,
              minHeight: 48,
            },
          },
          options.map((option) => createElement('option', { key: option.value, value: option.value }, option.label)),
        )}
      </View>
    );
  }
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={() => setOpen(true)} style={styles.input}>
        <Text style={text(16)}>{current}</Text>
      </Pressable>
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable style={styles.modalBackdrop} onPress={() => setOpen(false)}>
          <View style={styles.modalCard}>
            {options.map((option) => (
              <Pressable
                key={option.value}
                accessibilityRole="button"
                accessibilityLabel={option.label}
                onPress={() => {
                  onValue(option.value);
                  setOpen(false);
                }}
                style={styles.modalRow}
              >
                <Text style={text(16)}>{option.label}</Text>
              </Pressable>
            ))}
          </View>
        </Pressable>
      </Modal>
    </View>
  );
}

export function DemoBanner({ label }: { label: string }) {
  return (
    <View style={styles.banner} accessibilityRole="text">
      <Text style={styles.bannerText}>{label}</Text>
    </View>
  );
}

export function LoadingState({ label = 'Loading MOVA', rows = 3 }: { label?: string; rows?: number }) {
  return (
    <View style={styles.skeletons} accessibilityRole="progressbar" accessibilityLabel={label}>
      {Array.from({ length: rows }, (_, index) => (
        <View key={index} style={styles.skeletonCard}>
          <Skeleton style={styles.skeletonPhoto} />
          <View style={styles.skeletonLines}>
            <Skeleton style={styles.skeletonLineWide} />
            <Skeleton style={styles.skeletonLine} />
          </View>
        </View>
      ))}
    </View>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <View style={styles.state} accessibilityRole="alert">
      <View style={[styles.stateIcon, styles.stateIconError]}>
        <Icon name="cloud-offline-outline" size={22} color={colors.danger} />
      </View>
      <Text style={styles.errorTitle}>Something stalled</Text>
      <Text style={styles.stateText}>{message}</Text>
      {onRetry ? <Button label="Try again" icon="refresh" tone="ghost" onPress={onRetry} /> : null}
    </View>
  );
}

export function EmptyState({ title, body, icon = 'sparkles-outline' }: { title: string; body: string; icon?: IconName }) {
  return (
    <View style={styles.state}>
      <View style={styles.stateIcon}>
        <Icon name={icon} size={22} color={colors.brand} />
      </View>
      <Text style={styles.emptyTitle}>{title}</Text>
      <Text style={styles.stateText}>{body}</Text>
    </View>
  );
}

/** A section title in display type, with an optional link on the right. */
export function SectionHeader({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  return (
    <View style={styles.sectionHead}>
      <Text accessibilityRole="header" style={styles.sectionTitle}>{title}</Text>
      {action && onAction ? (
        <Pressable accessibilityRole="link" onPress={onAction} style={styles.sectionAction} hitSlop={8}>
          <Text style={styles.sectionActionText}>{action}</Text>
          <Icon name="arrow-forward" size={14} color={colors.brand} />
        </Pressable>
      ) : null}
    </View>
  );
}

/** Shows a spinner while the first load runs and an error with Try again if any query failed. */
export function QueryStatus({
  queries,
  label,
}: {
  queries: { data: unknown; error: string | null; loading: boolean; reload: () => void }[];
  label: string;
}) {
  const view = queryView(...queries);
  if (view === 'error') {
    return <ErrorState message={queryError(...queries) ?? 'Something went wrong.'} onRetry={() => queries.filter((query) => query.error).forEach((query) => query.reload())} />;
  }
  if (view === 'loading') return <LoadingState label={label} />;
  return null;
}

export function Button({
  label,
  onPress,
  tone = 'lime',
  disabled,
  accessibilityLabel,
  icon,
}: {
  label: string;
  onPress: () => void;
  // dark and outline sit on an orange banner: a near-black button, and a near-black outline.
  tone?: 'lime' | 'soft' | 'ghost' | 'danger' | 'dark' | 'outline';
  disabled?: boolean;
  accessibilityLabel?: string;
  icon?: IconName;
}) {
  const ink =
    tone === 'lime' ? colors.primaryInk : tone === 'soft' ? colors.limeInk : tone === 'danger' ? colors.danger : tone === 'dark' ? colors.onDark : tone === 'outline' ? colors.orangeInk : colors.text;
  return (
    <PressScale
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: Boolean(disabled) }}
      disabled={disabled}
      onPress={onPress}
      style={[
        styles.button,
        tone === 'lime' && styles.buttonLime,
        tone === 'soft' && styles.buttonSoft,
        tone === 'ghost' && styles.buttonGhost,
        tone === 'danger' && styles.buttonDanger,
        tone === 'dark' && styles.buttonDark,
        tone === 'outline' && styles.buttonOutline,
      ]}
    >
      {icon ? <Icon name={icon} size={18} color={ink} /> : null}
      <Text style={[styles.buttonText, { color: ink }]}>{label}</Text>
    </PressScale>
  );
}

export function Field({ label, style, ...props }: TextInputProps & { label: string }) {
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        placeholderTextColor={colors.muted}
        accessibilityLabel={label}
        style={[styles.input, style]}
        {...props}
      />
    </View>
  );
}

export function CitySwitch({ city, onChange }: { city: City; onChange: (city: City) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <View style={styles.locationWrap}>
      <Text style={styles.locationRegion}>{REGION_LABEL}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Location, ${CITY_LABEL[city]}`}
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen(true)}
        style={styles.locationTrigger}
      >
        <View style={styles.locationCopy}>
          <Text style={styles.locationKicker}>Location</Text>
          <Text style={styles.locationValue}>{CITY_LABEL[city]}</Text>
        </View>
        <Ionicons name="chevron-down" size={18} color={colors.text} />
      </Pressable>
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <View style={styles.locationBackdrop}>
          <Pressable style={StyleSheet.absoluteFillObject} onPress={() => setOpen(false)} accessibilityRole="button" accessibilityLabel="Close location menu" />
          <View style={styles.locationSheet}>
            <Text style={styles.locationSheetTitle}>{REGION_LABEL}</Text>
            <Text style={styles.locationSheetBody}>Pick a city to filter feeds, courts, and groups nearby.</Text>
            {CITIES.map((item) => {
              const selected = item === city;
              return (
                <Pressable
                  key={item}
                  accessibilityRole="button"
                  accessibilityLabel={CITY_LABEL[item]}
                  accessibilityState={{ selected }}
                  onPress={() => {
                    onChange(item);
                    setOpen(false);
                  }}
                  style={[styles.locationOption, selected && styles.locationOptionOn]}
                >
                  <Text style={[styles.locationOptionText, selected && styles.locationOptionTextOn]}>{CITY_LABEL[item]}</Text>
                  {selected ? <Ionicons name="checkmark" size={18} color={colors.primaryInk} /> : null}
                </Pressable>
              );
            })}
          </View>
        </View>
      </Modal>
    </View>
  );
}

export function SportChips({
  sport,
  onChange,
  allowAll = true,
}: {
  sport: Sport | 'all';
  onChange: (sport: Sport | 'all') => void;
  allowAll?: boolean;
}) {
  const options: (Sport | 'all')[] = allowAll ? ['all', ...SPORTS] : [...SPORTS];
  return (
    <View style={styles.chips}>
      {options.map((item) => {
        const selected = item === sport;
        const label = item === 'all' ? 'All sports' : SPORT_LABEL[item];
        return (
          <PressScale
            key={item}
            accessibilityRole="button"
            accessibilityLabel={label}
            accessibilityState={{ selected }}
            haptic="select"
            onPress={() => onChange(item)}
            style={[styles.chip, selected && styles.chipOn]}
          >
            <Text style={[styles.chipText, selected && styles.chipTextOn]}>{label}</Text>
          </PressScale>
        );
      })}
    </View>
  );
}

/** An on/off row: a label, a short line of help, and a switch that turns lime when on. */
export function Toggle({ label, help, value, onValue }: { label: string; help?: string; value: boolean; onValue: (value: boolean) => void }) {
  return (
    <PressScale
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: value }}
      haptic="select"
      onPress={() => onValue(!value)}
      style={[styles.toggle, value && styles.toggleOn]}
    >
      <View style={styles.toggleCopy}>
        <Text style={styles.toggleLabel}>{label}</Text>
        {help ? <Text style={styles.toggleHelp}>{help}</Text> : null}
      </View>
      <View style={[styles.toggleTrack, value && styles.toggleTrackOn]}>
        <View style={[styles.toggleKnob, value && styles.toggleKnobOn]} />
      </View>
    </PressScale>
  );
}

/** A short row of choices, one selected, like 4 / 8 / 12 weeks. */
export function ChoiceChips<T extends string | number>({
  label,
  value,
  options,
  onValue,
}: {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onValue: (value: T) => void;
}) {
  return (
    <View style={styles.choiceWrap}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <View style={styles.chips} accessibilityRole="radiogroup" accessibilityLabel={label}>
        {options.map((option) => {
          const selected = option.value === value;
          return (
            <PressScale
              key={String(option.value)}
              accessibilityRole="radio"
              accessibilityLabel={option.label}
              accessibilityState={{ selected, checked: selected }}
              haptic="select"
              onPress={() => onValue(option.value)}
              style={[styles.chip, selected && styles.chipOn]}
            >
              <Text style={[styles.chipText, selected && styles.chipTextOn]}>{option.label}</Text>
            </PressScale>
          );
        })}
      </View>
    </View>
  );
}

export function Avatar({ name, color, size = 40, imageUrl }: { name: string; color: string; size?: number; imageUrl?: string | null }) {
  const initials = name
    .split(' ')
    .slice(0, 2)
    .map((part) => part[0] ?? '')
    .join('')
    .toUpperCase();
  const source = resolveImage(imageUrl);
  if (source) {
    return (
      <Image
        source={source}
        accessibilityLabel={`${name} photo`}
        style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color }}
      />
    );
  }
  return (
    <View
      accessibilityLabel={`${name} avatar`}
      style={[styles.avatar, { backgroundColor: color, width: size, height: size, borderRadius: size / 2 }]}
    >
      <Text style={[styles.avatarText, { fontSize: size * 0.34 }]}>{initials}</Text>
    </View>
  );
}

export function Pill({ label, tone = 'lime' }: { label: string; tone?: 'lime' | 'muted' | 'warn' | 'live' | 'gold' }) {
  return (
    <View style={[styles.pill, tone === 'warn' && styles.pillWarn, tone === 'muted' && styles.pillMuted, tone === 'live' && styles.pillLive, tone === 'gold' && styles.pillGold]}>
      {tone === 'live' ? <View style={styles.liveDot} /> : null}
      <Text style={[styles.pillText, tone === 'muted' && styles.pillTextMuted, tone === 'warn' && { color: colors.warn }, tone === 'live' && { color: colors.coral }, tone === 'gold' && { color: colors.gold }]}>{label}</Text>
    </View>
  );
}

export function Card({ children, onPress, label }: { children: ReactNode; onPress?: () => void; label?: string }) {
  if (!onPress) return <View style={styles.card}>{children}</View>;
  return (
    <PressScale accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={styles.card}>
      {children}
    </PressScale>
  );
}

export function IconButton({ label, onPress }: { label: string; onPress: PressableProps['onPress'] }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={styles.iconButton}>
      <Text style={styles.iconButtonText}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  lockup: { alignItems: 'flex-start' },
  lockupProminent: { alignItems: 'center', gap: 4 },
  tagProminent: { ...text(13, '600', colors.muted), letterSpacing: 0.3 },
  banner: { backgroundColor: colors.lime, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8, marginBottom: 12 },
  bannerText: { ...text(12, '700', colors.limeInk) },
  state: { paddingVertical: 28, gap: 10, alignItems: 'flex-start' },
  stateIcon: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.lime, alignItems: 'center', justifyContent: 'center' },
  stateIconError: { backgroundColor: colors.warnBg },
  skeletons: { gap: 12, paddingVertical: 8 },
  skeletonCard: { flexDirection: 'row', gap: 12, alignItems: 'center', backgroundColor: colors.bgRaised, borderRadius: radius.card, padding: 12, borderWidth: 1, borderColor: colors.line },
  skeletonPhoto: { width: 64, height: 64, borderRadius: 14 },
  skeletonLines: { flex: 1, gap: 10 },
  skeletonLineWide: { height: 14, width: '80%' },
  skeletonLine: { height: 12, width: '50%' },
  sectionHead: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12, marginTop: 8 },
  sectionTitle: { ...heading(24), flexShrink: 1 },
  sectionAction: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingBottom: 3 },
  sectionActionText: { ...text(13, '700', colors.brand) },
  stateText: { ...text(15, '400', colors.muted), lineHeight: 22 },
  errorTitle: { ...heading(22) },
  emptyTitle: { ...heading(22) },
  button: { borderRadius: 999, paddingHorizontal: 18, paddingVertical: 13, minHeight: 48, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 8 },
  buttonLime: { backgroundColor: colors.primary, ...glow },
  buttonSoft: { backgroundColor: colors.lime, borderWidth: 1, borderColor: colors.panelLine },
  buttonGhost: { backgroundColor: 'transparent', borderWidth: 1, borderColor: colors.field },
  buttonDanger: { backgroundColor: 'transparent', borderWidth: 1, borderColor: colors.danger },
  buttonDark: { backgroundColor: colors.panel },
  buttonOutline: { backgroundColor: 'transparent', borderWidth: 1.5, borderColor: colors.orangeInk },
  buttonText: { ...text(15, '800', colors.primaryInk), letterSpacing: 0.3 },
  pressed: { opacity: 0.75 },
  field: { gap: 6, marginBottom: 12 },
  fieldLabel: { ...text(13, '600', colors.muted) },
  input: {
    ...text(16),
    backgroundColor: colors.bgRaised,
    borderRadius: radius.field,
    borderWidth: 1,
    borderColor: colors.field,
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  locationWrap: { gap: 8 },
  locationRegion: { ...kicker(colors.brand) },
  locationTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    backgroundColor: colors.bgSunken,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  locationCopy: { flex: 1, gap: 2 },
  locationKicker: { ...text(12, '600', colors.muted) },
  locationValue: { ...text(17, '700') },
  locationBackdrop: {
    flex: 1,
    backgroundColor: colors.backdrop,
    justifyContent: 'flex-end',
    padding: 16,
  },
  locationSheet: {
    backgroundColor: colors.bgRaised,
    borderRadius: 24,
    padding: 20,
    gap: 10,
    borderWidth: 1,
    borderColor: colors.line,
    zIndex: 1,
  },
  locationSheetTitle: { ...text(18, '700') },
  locationSheetBody: { ...text(14, '400', colors.muted), lineHeight: 20, marginBottom: 4 },
  locationOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: 14,
    paddingVertical: 14,
    backgroundColor: colors.bgRaised,
  },
  locationOptionOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  locationOptionText: { ...text(16, '700') },
  locationOptionTextOn: { color: colors.primaryInk },
  switch: { flexDirection: 'row', backgroundColor: colors.bgSunken, borderRadius: 999, padding: 4, gap: 4 },
  switchItem: { flex: 1, borderRadius: 999, paddingVertical: 8, alignItems: 'center' },
  switchOn: { backgroundColor: colors.primary },
  switchText: { ...text(14, '700', colors.muted) },
  switchTextOn: { color: colors.primaryInk },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingVertical: 4 },
  choiceWrap: { gap: 4 },
  toggle: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.bgRaised, borderRadius: radius.field, borderWidth: 1, borderColor: colors.line, paddingHorizontal: 14, paddingVertical: 12 },
  toggleOn: { borderColor: colors.primary, backgroundColor: colors.lime },
  toggleCopy: { flex: 1, gap: 2 },
  toggleLabel: { ...text(15, '700') },
  toggleHelp: { ...text(13, '400', colors.muted), lineHeight: 18 },
  toggleTrack: { width: 46, height: 28, borderRadius: 14, backgroundColor: colors.bgSunken, borderWidth: 1, borderColor: colors.field, padding: 3, justifyContent: 'center' },
  toggleTrackOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  toggleKnob: { width: 20, height: 20, borderRadius: 10, backgroundColor: colors.muted },
  toggleKnobOn: { backgroundColor: colors.primaryInk, alignSelf: 'flex-end' },
  chip: { borderRadius: 999, borderWidth: 1, borderColor: colors.field, paddingHorizontal: 12, paddingVertical: 8 },
  chipOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { ...text(13, '700', colors.muted) },
  chipTextOn: { color: colors.primaryInk },
  avatar: { alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontFamily: sans, fontWeight: '800', color: colors.primaryInk },
  pill: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.lime, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  pillLive: { backgroundColor: colors.coralSoft },
  pillGold: { backgroundColor: colors.goldSoft, borderWidth: 1, borderColor: colors.goldLine },
  liveDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.coral },
  pillWarn: { backgroundColor: colors.warnBg },
  pillMuted: { backgroundColor: colors.bgSunken },
  pillText: { ...text(12, '800', colors.limeInk), letterSpacing: 0.3 },
  pillTextMuted: { color: colors.muted },
  card: { backgroundColor: colors.bgRaised, borderRadius: radius.card, padding: 16, borderWidth: 1, borderColor: colors.line, gap: 8, ...lift },
  iconButton: { paddingHorizontal: 10, paddingVertical: 8 },
  iconButtonText: { ...text(13, '700', colors.text) },
  modalBackdrop: { flex: 1, backgroundColor: colors.backdrop, justifyContent: 'flex-end' },
  modalCard: { backgroundColor: colors.bgRaised, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 16 },
  modalRow: { paddingVertical: 12 },
});
