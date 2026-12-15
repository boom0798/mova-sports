import { type ReactNode } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import type { ChatSummary, Sport } from '../domain/types';
import { Avatar, Icon } from './components';
import { PressScale } from './motion';
import { colors, text } from './theme';

type IconName = Parameters<typeof Icon>[0]['name'];

export const SPORT_GLYPH: Record<Sport, IconName> = {
  pickleball: 'tennisball-outline',
  running: 'walk-outline',
  hiking: 'trail-sign-outline',
  basketball: 'basketball-outline',
  zumba: 'musical-notes-outline',
  step_dance: 'footsteps-outline',
};

/** The other person's avatar in a direct chat; a sport mark for session chats; a group mark for group chats. */
export function ChatMark({ chat, size = 48 }: { chat: Pick<ChatSummary, 'kind' | 'title' | 'sport' | 'other'>; size?: number }) {
  if (chat.kind === 'direct' && chat.other) {
    return <Avatar name={chat.other.displayName} color={chat.other.avatarColor} imageUrl={chat.other.avatarUrl} size={size} />;
  }
  const glyph: IconName = chat.sport ? SPORT_GLYPH[chat.sport] : 'chatbubbles-outline';
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no"
      style={[
        styles.mark,
        { width: size, height: size, borderRadius: chat.kind === 'group' ? size * 0.32 : size / 2 },
        chat.kind === 'group' ? styles.markGroup : styles.markEvent,
      ]}
    >
      <Icon name={chat.kind === 'group' ? 'people-outline' : glyph} size={Math.round(size * 0.44)} color={colors.limeInk} />
      {chat.kind === 'group' && chat.sport ? (
        <View style={styles.markCorner}>
          <Icon name={glyph} size={12} color={colors.primaryInk} />
        </View>
      ) : null}
    </View>
  );
}

export interface SheetOption {
  key: string;
  label: string;
  icon?: IconName;
  danger?: boolean;
  onPress: () => void;
}

/** A bottom sheet with a short title and a list of choices. */
export function ChatSheet({
  visible,
  title,
  body,
  options,
  onClose,
  children,
}: {
  visible: boolean;
  title: string;
  body?: string;
  options: SheetOption[];
  onClose: () => void;
  children?: ReactNode;
}) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFillObject} onPress={onClose} accessibilityRole="button" accessibilityLabel="Close" />
        <View style={styles.sheet}>
          <View style={styles.grabber} />
          <Text accessibilityRole="header" style={styles.sheetTitle}>{title}</Text>
          {body ? <Text style={styles.sheetBody} numberOfLines={4}>{body}</Text> : null}
          {children}
          {options.map((option) => (
            <PressScale
              key={option.key}
              accessibilityRole="button"
              accessibilityLabel={option.label}
              haptic="select"
              onPress={option.onPress}
              style={styles.option}
            >
              {option.icon ? <Icon name={option.icon} size={18} color={option.danger ? colors.danger : colors.text} /> : null}
              <Text style={[styles.optionText, option.danger && { color: colors.danger }]}>{option.label}</Text>
            </PressScale>
          ))}
          <Pressable accessibilityRole="button" accessibilityLabel="Cancel" onPress={onClose} style={styles.cancel}>
            <Text style={styles.cancelText}>Cancel</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  mark: { alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  markEvent: { backgroundColor: colors.lime, borderColor: colors.lime },
  markGroup: { backgroundColor: colors.bgSunken, borderColor: colors.line },
  markCorner: {
    position: 'absolute',
    right: -3,
    bottom: -3,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: colors.primary,
    borderWidth: 2,
    borderColor: colors.bgRaised,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backdrop: { flex: 1, backgroundColor: colors.backdrop, justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: colors.bgSheet,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 24,
    gap: 6,
    width: '100%',
    maxWidth: 520,
    alignSelf: 'center',
  },
  grabber: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: colors.line, marginBottom: 8 },
  sheetTitle: { ...text(17, '800') },
  sheetBody: { ...text(14, '400', colors.muted), lineHeight: 20, marginBottom: 6 },
  option: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14, paddingHorizontal: 4, borderTopWidth: 1, borderTopColor: colors.line },
  optionText: { ...text(16, '600') },
  cancel: { marginTop: 6, alignItems: 'center', paddingVertical: 12, borderRadius: 999, backgroundColor: colors.bgSunken },
  cancelText: { ...text(15, '700', colors.muted) },
});
