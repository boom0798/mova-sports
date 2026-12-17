import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { CHAT_MAX, CHAT_POLL_MS, REPORT_REASONS, chatMessageProblem, groupByDay, timeLabel } from '../../../src/domain/chat';
import type { ChatMessage, ChatThread } from '../../../src/domain/types';
import { useApp } from '../../../src/state/AppContext';
import { useQuery } from '../../../src/state/useQuery';
import { Avatar, EmptyState, ErrorState, Icon, LoadingState, Screen } from '../../../src/ui/components';
import { Banner } from '../../../src/ui/banner';
import { ChatMark, ChatSheet, type SheetOption } from '../../../src/ui/chat';
import { PressScale, tapFeedback } from '../../../src/ui/motion';
import { colors, kicker, radius, text } from '../../../src/ui/theme';

const REASON_LABEL: Record<(typeof REPORT_REASONS)[number], string> = {
  spam: 'Spam',
  harassment: 'Harassment',
  safety: 'Safety concern',
  other: 'Something else',
};

type Sheet =
  | { kind: 'message'; message: ChatMessage }
  | { kind: 'menu' }
  | { kind: 'reportProfile' }
  | { kind: 'confirmBlock' }
  | null;

export default function ChatScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { api, user, epoch } = useApp();
  const thread = useQuery(() => api.getChat(id), [id, epoch, user?.id]);
  const chat = thread.data;
  const [messages, setMessages] = useState<ChatMessage[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [sheet, setSheet] = useState<Sheet>(null);
  const scroll = useRef<ScrollView>(null);
  const nearBottom = useRef(true);
  const lastSeen = useRef<string | null>(null);
  const canChat = Boolean(chat && !chat.blocked);

  const load = useCallback(async () => {
    try {
      const next = await api.listChatMessages(id);
      setMessages((current) => (same(current, next) ? current : next));
      setLoadError(null);
      const newest = next[next.length - 1];
      // Mark read on open, then only when something new from someone else arrives.
      if (lastSeen.current === null || (newest && newest.id !== lastSeen.current && !newest.mine)) {
        lastSeen.current = newest?.id ?? '';
        void api.markChatRead(id).catch(() => undefined);
      }
    } catch (reason) {
      setLoadError(reason instanceof Error ? reason.message : 'Messages did not load.');
    }
  }, [api, id]);

  useEffect(() => {
    if (!canChat) return;
    void load();
    const timer = setInterval(() => void load(), CHAT_POLL_MS);
    return () => clearInterval(timer);
  }, [canChat, load]);

  const count = messages?.length ?? 0;
  useEffect(() => {
    if (!count) return;
    if (nearBottom.current) requestAnimationFrame(() => scroll.current?.scrollToEnd({ animated: true }));
  }, [count]);

  const groups = useMemo(() => groupByDay(messages ?? []), [messages]);
  const tooLong = draft.trim().length > CHAT_MAX;
  const problem = tooLong ? chatMessageProblem(draft) : null;
  const empty = draft.trim().length === 0;

  async function send() {
    if (empty || sending) return;
    const error = chatMessageProblem(draft);
    if (error) {
      setSendError(error);
      return;
    }
    setSending(true);
    setSendError(null);
    try {
      const sent = await api.sendChatMessage(id, draft);
      tapFeedback('light');
      setDraft('');
      nearBottom.current = true;
      lastSeen.current = sent.id;
      setMessages((current) => (current?.some((item) => item.id === sent.id) ? current : [...(current ?? []), sent]));
    } catch (reason) {
      setSendError(reason instanceof Error ? reason.message : 'That did not send. Try again.');
    } finally {
      setSending(false);
    }
  }

  function onScroll(event: NativeSyntheticEvent<NativeScrollEvent>) {
    const { contentOffset, contentSize, layoutMeasurement } = event.nativeEvent;
    nearBottom.current = contentSize.height - (contentOffset.y + layoutMeasurement.height) < 120;
  }

  async function reportMessage(message: ChatMessage, reason: string) {
    setSheet(null);
    setSelected(null);
    try {
      const excerpt = message.body.length > 200 ? `${message.body.slice(0, 200)}…` : message.body;
      await api.report({ targetType: 'message', targetId: message.id, reason, details: `Message from ${message.sender.displayName}: "${excerpt}"` });
      setNotice('Thanks. A moderator will take a look.');
    } catch (reason) {
      setNotice(reason instanceof Error ? reason.message : 'The report did not send. Try again.');
    }
  }

  async function reportProfile(reason: string) {
    setSheet(null);
    if (!chat?.other) return;
    try {
      await api.report({ targetType: 'profile', targetId: chat.other.id, reason, details: 'Reported from a direct chat.' });
      setNotice('Thanks. A moderator will take a look.');
    } catch (reason) {
      setNotice(reason instanceof Error ? reason.message : 'The report did not send. Try again.');
    }
  }

  async function block() {
    setSheet(null);
    if (!chat?.other) return;
    try {
      await api.block(chat.other.id);
      setMessages([]);
      thread.reload();
    } catch (reason) {
      setNotice(reason instanceof Error ? reason.message : 'Could not block. Try again.');
    }
  }

  const firstName = chat?.other?.displayName.split(' ')[0] ?? 'them';
  const sheetProps = sheetFor(sheet, {
    chat,
    firstName,
    onReportMessage: (message, reason) => void reportMessage(message, reason),
    onReportProfile: (reason) => void reportProfile(reason),
    onBlock: () => void block(),
    goTo: setSheet,
  });

  return (
    <Screen>
      <Stack.Screen
        options={{
          headerTitle: chat ? () => <HeaderTitle chat={chat} /> : 'Chat',
          headerRight: chat
            ? () =>
                chat.kind === 'direct' ? (
                  <Pressable accessibilityRole="button" accessibilityLabel="Chat options" hitSlop={10} onPress={() => setSheet({ kind: 'menu' })} style={styles.headerButton}>
                    <Icon name="ellipsis-vertical" size={20} color={colors.text} />
                  </Pressable>
                ) : (
                  <Pressable
                    accessibilityRole="link"
                    accessibilityLabel={chat.kind === 'event' ? 'Open the session' : 'Open the group'}
                    hitSlop={10}
                    onPress={() => router.push(chat.kind === 'event' ? `/(main)/event/${chat.refId}` : `/(main)/community/${chat.refId}`)}
                    style={styles.headerButton}
                  >
                    <Icon name="information-circle-outline" size={22} color={colors.text} />
                  </Pressable>
                )
            : undefined,
        }}
      />
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={Platform.OS === 'ios' ? 96 : 0}>
        {thread.loading && !thread.data ? (
          <View style={styles.pad}>
            <LoadingState label="Loading chat" rows={2} />
          </View>
        ) : null}
        {thread.error ? (
          <View style={styles.pad}>
            <ErrorState message={thread.error} onRetry={thread.reload} />
          </View>
        ) : null}
        {!thread.loading && !thread.error && !chat ? (
          <View style={styles.pad}>
            <EmptyState icon="chatbubbles-outline" title="Chat not available" body="You may have left the session or group, or this chat was closed." />
          </View>
        ) : null}

        {chat ? (
          <>
            <ScrollView
              ref={scroll}
              style={styles.flex}
              contentContainerStyle={styles.thread}
              onScroll={onScroll}
              scrollEventThrottle={64}
              keyboardShouldPersistTaps="handled"
              onContentSizeChange={() => {
                if (nearBottom.current) scroll.current?.scrollToEnd({ animated: false });
              }}
            >
              {chat.blocked ? (
                <View style={styles.banner} accessibilityRole="text">
                  <View style={styles.bannerIcon}>
                    <Icon name="shield-checkmark-outline" size={20} color={colors.limeInk} />
                  </View>
                  <View style={styles.flex}>
                    <Text style={styles.bannerTitle}>This chat is closed</Text>
                    <Text style={styles.bannerBody}>One of you blocked the other, so messages are hidden and nobody can send. You can manage blocks in Settings.</Text>
                  </View>
                </View>
              ) : null}
              {canChat && messages === null && !loadError ? <LoadingState label="Loading messages" rows={2} /> : null}
              {canChat && loadError && messages === null ? <ErrorState message={loadError} onRetry={() => void load()} /> : null}
              {canChat && messages && messages.length === 0 && chat.kind === 'direct' ? (
                <View style={styles.match}>
                  <Banner kicker="It's a match" icon="hand-right" title={`You and ${chat.title.split(' ')[0]} matched`} body="Say hello and plan a game." />
                </View>
              ) : null}
              {canChat && messages && messages.length === 0 && chat.kind !== 'direct' ? (
                <View style={styles.start}>
                  <ChatMark chat={chat} size={64} />
                  <Text style={styles.startTitle}>{chat.title}</Text>
                  <Text style={styles.startBody}>
                    {chat.kind === 'event' ? 'Only the host and players who are going can read this chat.' : 'Only group members can read this chat.'}
                  </Text>
                </View>
              ) : null}
              {groups.map((group) => (
                <View key={group.key} style={styles.day}>
                  <View style={styles.dayRow} accessibilityRole="header">
                    <View style={styles.dayLine} />
                    <Text style={styles.dayLabel}>{group.label}</Text>
                    <View style={styles.dayLine} />
                  </View>
                  {group.items.map(({ message, firstOfRun, lastOfRun }) => (
                    <Bubble
                      key={message.id}
                      message={message}
                      showSender={chat.kind !== 'direct' && !message.mine && firstOfRun}
                      showAvatarColumn={chat.kind !== 'direct' && !message.mine}
                      firstOfRun={firstOfRun}
                      lastOfRun={lastOfRun}
                      selected={selected === message.id}
                      onPress={() => setSelected((current) => (current === message.id ? null : message.id))}
                      onMore={() => setSheet({ kind: 'message', message })}
                    />
                  ))}
                </View>
              ))}
            </ScrollView>

            {notice ? (
              <Pressable accessibilityRole="button" accessibilityLabel={`${notice} Dismiss`} onPress={() => setNotice(null)} style={styles.notice}>
                <Icon name="checkmark-circle" size={16} color={colors.brand} />
                <Text style={styles.noticeText}>{notice}</Text>
              </Pressable>
            ) : null}

            {canChat ? (
              <View style={styles.composerWrap}>
                {problem || sendError ? (
                  <Text accessibilityRole="alert" style={styles.composerError}>
                    {problem ?? sendError}
                  </Text>
                ) : null}
                <View style={styles.composer}>
                  <TextInput
                    value={draft}
                    onChangeText={(value) => {
                      setDraft(value);
                      if (sendError) setSendError(null);
                    }}
                    placeholder={chat.kind === 'direct' ? `Message ${firstName}` : 'Message the group'}
                    placeholderTextColor={colors.muted}
                    accessibilityLabel="Message"
                    multiline
                    style={styles.input}
                    onSubmitEditing={() => void send()}
                    blurOnSubmit={false}
                    onKeyPress={(event) => {
                      // On the web, Enter sends and Shift+Enter adds a line.
                      const native = event.nativeEvent as { key: string; shiftKey?: boolean };
                      if (Platform.OS === 'web' && native.key === 'Enter' && !native.shiftKey) {
                        (event as unknown as { preventDefault?: () => void }).preventDefault?.();
                        void send();
                      }
                    }}
                  />
                  <PressScale
                    accessibilityRole="button"
                    accessibilityLabel="Send"
                    accessibilityState={{ disabled: empty || tooLong || sending }}
                    disabled={empty || tooLong || sending}
                    haptic="none"
                    onPress={() => void send()}
                    style={styles.send}
                  >
                    <Icon name="arrow-up" size={20} color={colors.primaryInk} />
                  </PressScale>
                </View>
                {draft.trim().length > CHAT_MAX - 100 ? (
                  <Text style={[styles.counter, tooLong && { color: colors.danger }]}>
                    {draft.trim().length}/{CHAT_MAX}
                  </Text>
                ) : null}
              </View>
            ) : null}
          </>
        ) : null}
      </KeyboardAvoidingView>
      {sheetProps ? <ChatSheet visible {...sheetProps} onClose={() => setSheet(null)} /> : null}
    </Screen>
  );
}

function same(a: ChatMessage[] | null, b: ChatMessage[]): boolean {
  if (!a || a.length !== b.length) return false;
  return a.every((item, index) => item.id === b[index]?.id);
}

function sheetFor(
  sheet: Sheet,
  input: {
    chat: ChatThread | null;
    firstName: string;
    onReportMessage: (message: ChatMessage, reason: string) => void;
    onReportProfile: (reason: string) => void;
    onBlock: () => void;
    goTo: (sheet: Sheet) => void;
  },
): { title: string; body?: string; options: SheetOption[] } | null {
  if (!sheet) return null;
  if (sheet.kind === 'message') {
    return {
      title: 'Report this message?',
      body: `“${sheet.message.body}”`,
      options: REPORT_REASONS.map((reason) => ({
        key: reason,
        label: REASON_LABEL[reason],
        icon: 'flag-outline',
        onPress: () => input.onReportMessage(sheet.message, reason),
      })),
    };
  }
  if (sheet.kind === 'reportProfile') {
    return {
      title: `Report ${input.firstName}?`,
      body: 'A moderator reviews every report. They will not know it was you.',
      options: REPORT_REASONS.map((reason) => ({
        key: reason,
        label: REASON_LABEL[reason],
        icon: 'flag-outline',
        onPress: () => input.onReportProfile(reason),
      })),
    };
  }
  if (sheet.kind === 'confirmBlock') {
    return {
      title: `Block ${input.firstName}?`,
      body: 'You will not see each other’s messages, and this chat closes for both of you. You can unblock later in Settings.',
      options: [{ key: 'block', label: `Block ${input.firstName}`, icon: 'ban-outline', danger: true, onPress: input.onBlock }],
    };
  }
  const other = input.chat?.other;
  const options: SheetOption[] = [];
  if (other) {
    options.push({
      key: 'profile',
      label: 'View profile',
      icon: 'person-outline',
      onPress: () => {
        input.goTo(null);
        router.push(`/(main)/user/${other.id}`);
      },
    });
    options.push({ key: 'report', label: 'Report profile', icon: 'flag-outline', onPress: () => input.goTo({ kind: 'reportProfile' }) });
    if (!input.chat?.blocked) {
      options.push({ key: 'block', label: `Block ${input.firstName}`, icon: 'ban-outline', danger: true, onPress: () => input.goTo({ kind: 'confirmBlock' }) });
    }
  }
  return { title: input.chat?.title ?? 'Chat', options };
}

function HeaderTitle({ chat }: { chat: ChatThread }) {
  return (
    <View style={styles.header}>
      <ChatMark chat={chat} size={32} />
      <View style={styles.headerCopy}>
        <Text style={styles.headerTitle} numberOfLines={1}>
          {chat.title}
        </Text>
        <Text style={styles.headerSub} numberOfLines={1}>
          {chat.kind === 'direct' ? 'Sports partner' : `${chat.memberCount} ${chat.memberCount === 1 ? 'member' : 'members'}`}
        </Text>
      </View>
    </View>
  );
}

function Bubble({
  message,
  showSender,
  showAvatarColumn,
  firstOfRun,
  lastOfRun,
  selected,
  onPress,
  onMore,
}: {
  message: ChatMessage;
  showSender: boolean;
  showAvatarColumn: boolean;
  firstOfRun: boolean;
  lastOfRun: boolean;
  selected: boolean;
  onPress: () => void;
  onMore: () => void;
}) {
  const mine = message.mine;
  return (
    <View style={[styles.bubbleRow, mine ? styles.rowMine : styles.rowTheirs, lastOfRun ? styles.runEnd : null]}>
      {showAvatarColumn ? (
        <View style={styles.avatarColumn}>
          {firstOfRun ? <Avatar name={message.sender.displayName} color={message.sender.avatarColor} imageUrl={message.sender.avatarUrl} size={28} /> : null}
        </View>
      ) : null}
      <View style={[styles.bubbleStack, mine ? styles.stackMine : null]}>
        {showSender ? <Text style={styles.sender}>{message.sender.displayName}</Text> : null}
        <Pressable
          accessibilityRole="text"
          accessibilityLabel={`${mine ? 'You' : message.sender.displayName}, ${timeLabel(message.createdAt)}: ${message.body}`}
          accessibilityHint={mine ? undefined : 'Double tap for the time. Long press to report.'}
          accessibilityActions={mine ? undefined : [{ name: 'report', label: 'Report message' }]}
          onAccessibilityAction={mine ? undefined : (event) => event.nativeEvent.actionName === 'report' && onMore()}
          onPress={onPress}
          onLongPress={mine ? undefined : onMore}
          delayLongPress={350}
          style={[
            styles.bubble,
            mine ? styles.bubbleMine : styles.bubbleTheirs,
            mine && !firstOfRun ? styles.joinTopMine : null,
            mine && !lastOfRun ? styles.joinBottomMine : null,
            !mine && !firstOfRun ? styles.joinTopTheirs : null,
            !mine && !lastOfRun ? styles.joinBottomTheirs : null,
          ]}
        >
          <Text selectable style={[styles.bubbleText, mine ? styles.textMine : null]}>
            {message.body}
          </Text>
        </Pressable>
        {lastOfRun || selected ? (
          <View style={[styles.metaRow, mine ? styles.stackMine : null]}>
            <Text style={styles.meta}>{timeLabel(message.createdAt)}</Text>
            {selected && !mine ? (
              <Pressable accessibilityRole="button" accessibilityLabel="Report message" hitSlop={8} onPress={onMore} style={styles.reportLink}>
                <Icon name="flag-outline" size={12} color={colors.muted} />
                <Text style={styles.meta}>Report</Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}
      </View>
    </View>
  );
}

const BUBBLE = 20;
const JOIN = 6;

const styles = StyleSheet.create({
  flex: { flex: 1 },
  pad: { padding: 16 },
  thread: { paddingHorizontal: 14, paddingTop: 12, paddingBottom: 16, flexGrow: 1 },
  headerButton: { paddingHorizontal: 12, paddingVertical: 6 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10, maxWidth: 260 },
  headerCopy: { flexShrink: 1 },
  headerTitle: { ...text(16, '800') },
  headerSub: { ...text(12, '500', colors.muted) },
  banner: {
    flexDirection: 'row',
    gap: 12,
    alignItems: 'flex-start',
    backgroundColor: colors.bgRaised,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 14,
    marginBottom: 12,
  },
  bannerIcon: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.lime, alignItems: 'center', justifyContent: 'center' },
  bannerTitle: { ...text(15, '700') },
  bannerBody: { ...text(14, '400', colors.muted), lineHeight: 20, marginTop: 2 },
  match: { paddingVertical: 24 },
  start: { alignItems: 'center', gap: 8, paddingVertical: 40, paddingHorizontal: 24 },
  startTitle: { ...text(18, '800'), textAlign: 'center' },
  startBody: { ...text(14, '400', colors.muted), textAlign: 'center', lineHeight: 20 },
  day: { gap: 2 },
  dayRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginVertical: 12 },
  dayLine: { flex: 1, height: 1, backgroundColor: colors.line },
  dayLabel: { ...kicker(colors.muted), letterSpacing: 1 },
  bubbleRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, marginBottom: 2 },
  rowMine: { justifyContent: 'flex-end' },
  rowTheirs: { justifyContent: 'flex-start' },
  runEnd: { marginBottom: 10 },
  avatarColumn: { width: 28, alignSelf: 'flex-start', paddingTop: 20 },
  bubbleStack: { maxWidth: '78%', gap: 3, alignItems: 'flex-start' },
  stackMine: { alignItems: 'flex-end', alignSelf: 'flex-end' },
  sender: { ...text(12, '700', colors.muted), marginLeft: 4 },
  bubble: { borderRadius: BUBBLE, paddingHorizontal: 14, paddingVertical: 9 },
  bubbleMine: { backgroundColor: colors.primary },
  bubbleTheirs: { backgroundColor: colors.bgRaised, borderWidth: 1, borderColor: colors.line },
  joinTopMine: { borderTopRightRadius: JOIN },
  joinBottomMine: { borderBottomRightRadius: JOIN },
  joinTopTheirs: { borderTopLeftRadius: JOIN },
  joinBottomTheirs: { borderBottomLeftRadius: JOIN },
  bubbleText: { ...text(15, '400', colors.text), lineHeight: 21 },
  textMine: { color: colors.primaryInk, fontWeight: '500' },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 4 },
  meta: { ...text(12, '500', colors.muted) },
  reportLink: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  notice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: 14,
    marginBottom: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 14,
    backgroundColor: colors.lime,
  },
  noticeText: { ...text(13, '600', colors.limeInk), flex: 1 },
  composerWrap: {
    paddingHorizontal: 12,
    paddingTop: 8,
    paddingBottom: Platform.OS === 'ios' ? 24 : 12,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    backgroundColor: colors.bgRaised,
    gap: 6,
  },
  composer: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  input: {
    ...text(16),
    flex: 1,
    minHeight: 44,
    maxHeight: 140,
    backgroundColor: colors.bgRaised,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: colors.field,
    paddingHorizontal: 16,
    paddingTop: 11,
    paddingBottom: 11,
  },
  send: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  composerError: { ...text(13, '600', colors.danger), paddingHorizontal: 6 },
  counter: { ...text(12, '600', colors.muted), alignSelf: 'flex-end', paddingRight: 56 },
});
