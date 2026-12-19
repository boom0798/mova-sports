import { Ionicons } from '@expo/vector-icons';
import type { ComponentProps, ReactNode } from 'react';
import { createElement } from 'react';
import { Image, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SPORT_LABEL } from '../domain/sports';
import { SPORTS, type Sport } from '../domain/types';
import { resolveImage } from './images';
import { PressScale } from './motion';
import { SPORT_ICON } from './postCover';
import { colors, heading, kicker, lift, text } from './theme';

type IconName = ComponentProps<typeof Ionicons>['name'];

/** A titled card that holds one part of a create form, so a long form reads as a few short steps. */
export function FormSection({ step, title, hint, children }: { step?: number; title: string; hint?: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <View style={styles.sectionHead}>
        {step ? (
          <View style={styles.step}>
            <Text style={styles.stepText}>{step}</Text>
          </View>
        ) : null}
        <View style={styles.flex}>
          <Text accessibilityRole="header" style={styles.sectionTitle}>
            {title}
          </Text>
          {hint ? <Text style={styles.sectionHint}>{hint}</Text> : null}
        </View>
      </View>
      {children}
    </View>
  );
}

/** A big tappable option with an icon, for choosing what to make or what kind of group it is. */
export function ChoiceCard({
  icon,
  title,
  body,
  selected,
  onPress,
  compact,
}: {
  icon: IconName;
  title: string;
  body: string;
  selected?: boolean;
  onPress: () => void;
  compact?: boolean;
}) {
  return (
    <PressScale
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ selected: Boolean(selected) }}
      haptic="select"
      scaleTo={0.97}
      onPress={onPress}
      style={[styles.choice, compact && styles.choiceCompact, selected && styles.choiceOn]}
    >
      <View style={[styles.choiceIcon, selected && styles.choiceIconOn]}>
        <Ionicons name={icon} size={22} color={selected ? colors.orange : colors.orangeInk} />
      </View>
      <View style={styles.flex}>
        <Text style={styles.choiceTitle}>{title}</Text>
        <Text style={styles.choiceBody}>{body}</Text>
      </View>
      {selected ? <Ionicons name="checkmark-circle" size={22} color={colors.orange} /> : null}
    </PressScale>
  );
}

/** One row of short choices, like 4, 8, 12 spots or Today, Tomorrow, Saturday. Scrolls sideways when it is long. */
export function ChipRow<T extends string>({
  label,
  options,
  value,
  onChange,
  scroll,
}: {
  label?: string;
  options: { value: T; label: string; icon?: IconName }[];
  value: T | null;
  onChange: (value: T) => void;
  scroll?: boolean;
}) {
  const chips = options.map((option) => {
    const on = option.value === value;
    return (
      <PressScale
        key={option.value}
        accessibilityRole="button"
        accessibilityLabel={option.label}
        accessibilityState={{ selected: on }}
        haptic="select"
        onPress={() => onChange(option.value)}
        style={[styles.chip, on && styles.chipOn]}
      >
        {option.icon ? <Ionicons name={option.icon} size={16} color={on ? colors.limeInk : colors.muted} /> : null}
        <Text style={[styles.chipText, on && styles.chipTextOn]}>{option.label}</Text>
      </PressScale>
    );
  });
  return (
    <View style={styles.chipWrap}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      {scroll ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipScroll}>
          {chips}
        </ScrollView>
      ) : (
        <View style={styles.chips}>{chips}</View>
      )}
    </View>
  );
}

/** Sports as chips with their icons. */
export function SportPicker({ value, onChange }: { value: Sport; onChange: (sport: Sport) => void }) {
  return <ChipRow label="Sport" options={SPORTS.map((sport) => ({ value: sport, label: SPORT_LABEL[sport], icon: SPORT_ICON[sport] }))} value={value} onChange={onChange} />;
}

const web = createElement as unknown as (type: string, props: object | null, ...children: ReactNode[]) => ReactNode;

/** A large photo drop area that shows the picked photo, in place of a bare file button. */
export function PhotoTile({ value, onChange, label = 'Add a photo', hint = 'A photo makes people stop and look.' }: { value: string; onChange: (url: string) => void; label?: string; hint?: string }) {
  const source = resolveImage(value || null);
  const inner = source ? (
    <Image source={source} style={styles.photo} accessibilityLabel="Chosen photo" resizeMode="cover" />
  ) : (
    <View style={styles.photoEmpty}>
      <View style={styles.photoIcon}>
        <Ionicons name="image-outline" size={24} color={colors.orangeInk} />
      </View>
      <Text style={styles.photoLabel}>{label}</Text>
      <Text style={styles.photoHint}>{hint}</Text>
    </View>
  );
  const picker =
    Platform.OS === 'web'
      ? web(
          'label',
          { style: { display: 'block', cursor: 'pointer' } },
          inner,
          web('input', {
            type: 'file',
            accept: 'image/*',
            'aria-label': label,
            style: { position: 'absolute', width: 1, height: 1, opacity: 0 },
            onChange: (event: { currentTarget: { files?: ArrayLike<File> } }) => {
              const file = event.currentTarget.files?.[0];
              if (!file) return;
              const reader = new FileReader();
              reader.onload = () => onChange(String(reader.result ?? ''));
              reader.readAsDataURL(file);
            },
          }),
        )
      : (
          <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={() => void pickNative(onChange)}>
            {inner}
          </Pressable>
        );
  return (
    <View style={styles.photoWrap}>
      {picker}
      {value ? (
        <Pressable accessibilityRole="button" accessibilityLabel="Remove photo" onPress={() => onChange('')} style={styles.photoRemove}>
          <Ionicons name="close" size={16} color={colors.onDark} />
          <Text style={styles.photoRemoveText}>Remove</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

async function pickNative(onChange: (url: string) => void) {
  const ImagePicker = await import('expo-image-picker');
  const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!permission.granted) return;
  const result = await ImagePicker.launchImageLibraryAsync({ base64: true, quality: 0.6, mediaTypes: ['images'] });
  const asset = result.canceled ? null : result.assets[0];
  if (!asset) return;
  if (asset.base64) onChange(`data:${asset.mimeType ?? 'image/jpeg'};base64,${asset.base64}`);
  else if (asset.uri) onChange(asset.uri);
}

/** A small "how it will look" frame around a live preview. */
export function PreviewFrame({ children }: { children: ReactNode }) {
  return (
    <View style={styles.preview}>
      <Text style={styles.previewLabel}>How it will look</Text>
      <View pointerEvents="none">{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, gap: 2 },
  section: { backgroundColor: colors.bgRaised, borderRadius: 22, borderWidth: 1, borderColor: colors.line, padding: 16, gap: 12, ...lift },
  sectionHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  step: { width: 28, height: 28, borderRadius: 14, backgroundColor: colors.orange, alignItems: 'center', justifyContent: 'center' },
  stepText: { ...text(14, '800', colors.orangeInk) },
  sectionTitle: { ...heading(20) },
  sectionHint: { ...text(13, '500', colors.muted), lineHeight: 18 },
  choice: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.bgRaised, borderRadius: 18, borderWidth: 1.5, borderColor: colors.line, padding: 14 },
  choiceCompact: { padding: 12 },
  choiceOn: { borderColor: colors.orange, backgroundColor: colors.orangeSoft },
  choiceIcon: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.orangeSoft, alignItems: 'center', justifyContent: 'center' },
  choiceIconOn: { backgroundColor: colors.orangeInk },
  choiceTitle: { ...text(16, '800') },
  choiceBody: { ...text(13, '500', colors.muted), lineHeight: 18 },
  label: { ...text(13, '600', colors.muted) },
  chipWrap: { gap: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chipScroll: { gap: 8, paddingRight: 8 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 999, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.bg, paddingHorizontal: 14, paddingVertical: 9 },
  chipOn: { backgroundColor: colors.lime, borderColor: colors.lime },
  chipText: { ...text(14, '700', colors.muted) },
  chipTextOn: { color: colors.limeInk },
  photoWrap: { position: 'relative' },
  photo: { width: '100%', height: 180, borderRadius: 16, backgroundColor: colors.bgSunken },
  photoEmpty: { height: 150, borderRadius: 16, borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.orangeLine, backgroundColor: colors.orangeSoft, alignItems: 'center', justifyContent: 'center', gap: 4, padding: 12 },
  photoIcon: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.orange, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  photoLabel: { ...text(15, '800') },
  photoHint: { ...text(13, '500', colors.muted) },
  photoRemove: { position: 'absolute', right: 10, top: 10, flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: colors.scrim, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5 },
  photoRemoveText: { ...text(12, '700', colors.onDark) },
  preview: { gap: 8 },
  previewLabel: { ...kicker(colors.muted) },
});
