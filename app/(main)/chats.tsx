import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { CHAT_FILTERS, filterChats, previewLine, relativeTime, type ChatFilter } from '../../src/domain/chat';
import type { ChatSummary } from '../../src/domain/types';
import { useApp } from '../../src/state/AppContext';
import { useQuery } from '../../src/state/useQuery';
import { EmptyState, Icon, QueryStatus, Screen } from '../../src/ui/components';
import { ChatMark } from '../../src/ui/chat';
import { FadeIn, PressScale } from '../../src/ui/motion';
import { colors, kicker, radius, text } from '../../src/ui/theme';

const EMPTY: Record<ChatFilter, { title: string; body: string }> = {
  all: { title: 'No chats yet', body: 'Join a session or a group and its chat shows up here.' },
  direct: { title: 'No direct chats yet', body: 'When you match with a sports partner in Find partners, your chat opens here.' },
  event: { title: 'No session chats', body: 'RSVP to a session, or host one, to chat with the people going.' },
  group: { title: 'No group chats', body: 'Join a group to chat with its members.' },
};

export default function Chats() {
  const { api, user, epoch } = useApp();
  const [filter, setFilter] = useState<ChatFilter>('all');
  const [notice, setNotice] = useState<string | null>(null);
  const [opening, setOpening] = useState<string | null>(null);
  const chats = useQuery(() => (user ? api.listChats() : Promise.resolve([])), [epoch, user?.id]);
  const { reload } = chats;

  // Come back from a conversation and the unread counts are fresh.
  useFocusEffect(
    useCallback(() => {
      reload();
    }, [reload]),
  );

  const shown = useMemo(() => filterChats(chats.data ?? [], filter), [chats.data, filter]);
  const now = new Date();

  async function open(chat: ChatSummary) {
    setNotice(null);
    if (chat.id) {
      router.push(`/(main)/chat/${chat.id}`);
      return;
    }
    const key = `${chat.kind}:${chat.refId}`;
    setOpening(key);
    try {
      const id = chat.kind === 'event' ? await api.openEventChat(chat.refId ?? '') : await api.openGroupChat(chat.refId ?? '');
      router.push(`/(main)/chat/${id}`);
    } catch (reason) {
      setNotice(reason instanceof Error ? reason.message : 'That chat did not open. Try again.');
    } finally {
      setOpening(null);
    }
  }

  if (!user) {
    return (
      <Screen>
        <View style={styles.content}>
          <EmptyState icon="chatbubbles-outline" title="Sign in to chat" body="Your session, group and partner chats live here." />
        </View>
      </Screen>
    );
  }

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.chips} accessibilityRole="tablist">
          {CHAT_FILTERS.map((item) => {
            const selected = item.value === filter;
            const count = item.value === 'all' ? 0 : filterChats(chats.data ?? [], item.value).reduce((sum, chat) => sum + chat.unread, 0);
            return (
              <PressScale
                key={item.value}
                accessibilityRole="tab"
                accessibilityLabel={count ? `${item.label}, ${count} unread` : item.label}
                accessibilityState={{ selected }}
                haptic="select"
                onPress={() => setFilter(item.value)}
                style={[styles.chip, selected && styles.chipOn]}
              >
                <Text style={[styles.chipText, selected && styles.chipTextOn]}>{item.label}</Text>
                {count && !selected ? <View style={styles.chipDot} /> : null}
              </PressScale>
            );
          })}
        </View>

        {chats.data && (filter === 'all' || filter === 'direct') && !chats.data.some((chat) => chat.kind === 'direct') ? (
          <PressScale
            accessibilityRole="link"
            accessibilityLabel="Find partners. Match with a player nearby and your chat opens here."
            onPress={() => router.push('/(main)/partners')}
            style={styles.partner}
            scaleTo={0.985}
          >
            <View style={styles.partnerIcon}>
              <Icon name="radio-outline" size={20} color={colors.limeInk} />
            </View>
            <View style={styles.middle}>
              <Text style={styles.partnerTitle}>No partner chats yet</Text>
              <Text style={styles.preview}>Find a player nearby. When you both say yes, your chat opens here.</Text>
            </View>
            <Icon name="chevron-forward" size={18} color={colors.brand} />
          </PressScale>
        ) : null}

        <QueryStatus queries={[chats]} label="Loading chats" />
        {notice ? <Text accessibilityRole="alert" style={styles.notice}>{notice}</Text> : null}
        {chats.data && shown.length === 0 ? (
          <EmptyState icon="chatbubbles-outline" title={EMPTY[filter].title} body={EMPTY[filter].body} />
        ) : null}

        <View style={styles.list}>
          {shown.map((chat, index) => {
            const key = chat.id ?? `${chat.kind}:${chat.refId}`;
            const unread = chat.unread > 0;
            return (
              <FadeIn key={key} delay={Math.min(index, 8) * 30}>
                <PressScale
                  accessibilityRole="button"
                  accessibilityLabel={`${chat.title}. ${unread ? `${chat.unread} unread. ` : ''}${previewLine(chat)}`}
                  disabled={opening === key}
                  onPress={() => void open(chat)}
                  style={styles.row}
                  scaleTo={0.985}
                >
                  <ChatMark chat={chat} />
                  <View style={styles.middle}>
                    <View style={styles.titleRow}>
                      <Text style={[styles.title, unread && styles.titleUnread]} numberOfLines={1}>
                        {chat.title}
                      </Text>
                      <Text style={[styles.time, unread && styles.timeUnread]}>{relativeTime(chat.lastActivityAt, now)}</Text>
                    </View>
                    <View style={styles.titleRow}>
                      <Text style={[styles.preview, unread && styles.previewUnread]} numberOfLines={1}>
                        {previewLine(chat)}
                      </Text>
                      {unread ? (
                        <View style={styles.badge}>
                          <Text style={styles.badgeText}>{chat.unread > 99 ? '99+' : chat.unread}</Text>
                        </View>
                      ) : null}
                    </View>
                    <Text style={styles.kind}>
                      {chat.kind === 'direct' ? 'Partner' : chat.kind === 'event' ? 'Session' : 'Group'}
                      {chat.kind === 'direct' ? '' : ` · ${chat.memberCount} ${chat.memberCount === 1 ? 'person' : 'people'}`}
                    </Text>
                  </View>
                </PressScale>
              </FadeIn>
            );
          })}
        </View>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 14, paddingBottom: 48 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: radius.chip, borderWidth: 1, borderColor: colors.field, paddingHorizontal: 14, paddingVertical: 8 },
  chipOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { ...text(13, '700', colors.muted) },
  chipTextOn: { color: colors.primaryInk },
  chipDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.primary },
  notice: { ...text(14, '600', colors.danger) },
  list: { gap: 8 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.bgRaised,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  middle: { flex: 1, gap: 3, minWidth: 0 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { ...text(16, '600'), flex: 1 },
  titleUnread: { fontWeight: '800' },
  time: { ...text(12, '600', colors.muted) },
  timeUnread: { color: colors.brand },
  preview: { ...text(14, '400', colors.muted), flex: 1 },
  previewUnread: { color: colors.text, fontWeight: '600' },
  badge: { minWidth: 22, height: 22, borderRadius: 11, paddingHorizontal: 6, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  badgeText: { ...text(12, '800', colors.primaryInk) },
  kind: { ...kicker(colors.muted), letterSpacing: 0.8 },
  partner: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.bgRaised, borderRadius: 18, borderWidth: 1, borderColor: colors.line, padding: 12 },
  partnerIcon: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.lime, alignItems: 'center', justifyContent: 'center' },
  partnerTitle: { ...text(15, '800') },
});
