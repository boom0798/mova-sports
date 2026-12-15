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
import { colors, frame, sans, text } from './theme';

export function Screen({ children }: { children: ReactNode }) {
  return (
    <View style={styles.screen}>
      <View style={frame}>{children}</View>
    </View>
  );
}

const wordmark = require('../../assets/wordmark.png');

export function Wordmark({ prominent = false }: { prominent?: boolean }) {
  return (
    <View accessibilityRole="header" style={prominent ? styles.lockupProminent : styles.lockup}>
      <Image
        source={wordmark}
        style={prominent ? styles.wordmarkProminent : styles.wordmark}
        resizeMode="contain"
        accessibilityLabel="MOVA"
      />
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
              border: `1px solid ${colors.field}`,
              borderRadius: 12,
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

export function LoadingState({ label = 'Loading MOVA' }: { label?: string }) {
  return (
    <View style={styles.state} accessibilityRole="progressbar" accessibilityLabel={label}>
      <ActivityIndicator color={colors.link} />
      <Text style={styles.stateText}>{label}</Text>
    </View>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <View style={styles.state} accessibilityRole="alert">
      <Text style={styles.errorTitle}>Something stalled</Text>
      <Text style={styles.stateText}>{message}</Text>
      {onRetry ? (
        <Button label="Try again" onPress={onRetry} />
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

export function EmptyState({ title, body }: { title: string; body: string }) {
  return (
    <View style={styles.state}>
      <Text style={styles.emptyTitle}>{title}</Text>
      <Text style={styles.stateText}>{body}</Text>
    </View>
  );
}

export function Button({
  label,
  onPress,
  tone = 'lime',
  disabled,
  accessibilityLabel,
}: {
  label: string;
  onPress: () => void;
  tone?: 'lime' | 'soft' | 'ghost' | 'danger';
  disabled?: boolean;
  accessibilityLabel?: string;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: Boolean(disabled) }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        tone === 'lime' && styles.buttonLime,
        tone === 'soft' && styles.buttonSoft,
        tone === 'ghost' && styles.buttonGhost,
        tone === 'danger' && styles.buttonDanger,
        (pressed || disabled) && styles.pressed,
      ]}
    >
      <Text style={[styles.buttonText, tone !== 'lime' && styles.buttonTextLight]}>{label}</Text>
    </Pressable>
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
          <Pressable
            key={item}
            accessibilityRole="button"
            accessibilityLabel={label}
            accessibilityState={{ selected }}
            onPress={() => onChange(item)}
            style={[styles.chip, selected && styles.chipOn]}
          >
            <Text style={[styles.chipText, selected && styles.chipTextOn]}>{label}</Text>
          </Pressable>
        );
      })}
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

export function Pill({ label, tone = 'lime' }: { label: string; tone?: 'lime' | 'muted' | 'warn' }) {
  return (
    <View style={[styles.pill, tone === 'warn' && styles.pillWarn, tone === 'muted' && styles.pillMuted]}>
      <Text style={[styles.pillText, tone === 'muted' && styles.pillTextMuted]}>{label}</Text>
    </View>
  );
}

export function Card({ children, onPress, label }: { children: ReactNode; onPress?: () => void; label?: string }) {
  if (!onPress) return <View style={styles.card}>{children}</View>;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [styles.card, pressed && styles.pressed]}>
      {children}
    </Pressable>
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
  wordmark: { width: 104, height: 46 },
  wordmarkProminent: { width: 136, height: 60 },
  tagProminent: { ...text(13, '600', colors.muted), letterSpacing: 0.3 },
  banner: { backgroundColor: colors.lime, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8, marginBottom: 12 },
  bannerText: { ...text(12, '700', colors.limeInk) },
  state: { paddingVertical: 28, gap: 10, alignItems: 'flex-start' },
  stateText: { ...text(15, '400', colors.muted), lineHeight: 22 },
  errorTitle: { ...text(18, '700') },
  emptyTitle: { ...text(18, '700') },
  button: { borderRadius: 999, paddingHorizontal: 16, paddingVertical: 12, alignItems: 'center' },
  buttonLime: { backgroundColor: colors.primary },
  buttonSoft: { backgroundColor: colors.lime },
  buttonGhost: { backgroundColor: 'transparent', borderWidth: 1, borderColor: colors.field },
  buttonDanger: { backgroundColor: 'transparent', borderWidth: 1, borderColor: colors.danger },
  buttonText: { ...text(15, '700', colors.primaryInk) },
  buttonTextLight: { color: colors.text },
  pressed: { opacity: 0.75 },
  field: { gap: 6, marginBottom: 12 },
  fieldLabel: { ...text(13, '600', colors.muted) },
  input: {
    ...text(16),
    backgroundColor: colors.bgRaised,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.field,
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  locationWrap: { gap: 8 },
  locationRegion: { ...text(12, '700', colors.link), letterSpacing: 0.4, textTransform: 'uppercase' },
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
    backgroundColor: 'rgba(17, 19, 17, 0.42)',
    justifyContent: 'flex-end',
    padding: 16,
  },
  locationSheet: {
    backgroundColor: colors.bg,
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
  chip: { borderRadius: 999, borderWidth: 1, borderColor: colors.field, paddingHorizontal: 12, paddingVertical: 8 },
  chipOn: { backgroundColor: colors.lime, borderColor: colors.lime },
  chipText: { ...text(13, '600', colors.muted) },
  chipTextOn: { color: colors.limeInk },
  avatar: { alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontFamily: sans, fontWeight: '800', color: colors.text },
  pill: { alignSelf: 'flex-start', backgroundColor: colors.lime, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3 },
  pillWarn: { backgroundColor: colors.warnBg },
  pillMuted: { backgroundColor: colors.bgSunken },
  pillText: { ...text(12, '700', colors.text) },
  pillTextMuted: { color: colors.muted },
  card: { backgroundColor: colors.bgRaised, borderRadius: 16, padding: 14, borderWidth: 1, borderColor: colors.line, gap: 8 },
  iconButton: { paddingHorizontal: 10, paddingVertical: 8 },
  iconButtonText: { ...text(13, '700', colors.text) },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(20,20,20,0.35)', justifyContent: 'flex-end' },
  modalCard: { backgroundColor: colors.bgRaised, borderTopLeftRadius: 16, borderTopRightRadius: 16, padding: 12 },
  modalRow: { paddingVertical: 12 },
});
