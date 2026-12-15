import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { totalUnread } from '../../../src/domain/chat';
import { cityFeed } from '../../../src/domain/feed';
import { CITY_LABEL, SPORT_LABEL } from '../../../src/domain/sports';
import { SPORTS, type Sport } from '../../../src/domain/types';
import { useApp } from '../../../src/state/AppContext';
import { useAuthGate } from '../../../src/state/AuthGate';
import { useQuery } from '../../../src/state/useQuery';
import { Button, CitySwitch, EmptyState, ErrorState, LoadingState, Screen, Select, Wordmark } from '../../../src/ui/components';
import { FeedCard } from '../../../src/ui/feed';
import { RemoteImage } from '../../../src/ui/meetups';
import { TicketCard } from '../../../src/ui/ticket';
import { WaveMark } from '../../../src/ui/brand';
import { colors, heading, kicker, lift, text } from '../../../src/ui/theme';

const SPORT_OPTIONS = [{ value: 'all', label: 'All sports' }, ...SPORTS.map((item) => ({ value: item, label: SPORT_LABEL[item] }))];

export default function Home() {
  const { api, user, epoch, city, setCity } = useApp();
  const { requireAuth } = useAuthGate();
  const [sport, setSport] = useState<Sport | 'all'>('all');
  const [seed, setSeed] = useState(() => Date.now());
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const events = useQuery(() => api.listEvents({ city, sport: 'all', when: 'upcoming' }), [epoch, user?.id, city]);
  const posts = useQuery(() => api.listPosts({ city, sport: 'all', followingOnly: false }), [epoch, user?.id, city]);
  const clubs = useQuery(() => api.listCommunities({ city, sport: 'all' }), [epoch, user?.id, city]);
  const notes = useQuery(() => (user ? api.listNotifications() : Promise.resolve([])), [epoch, user?.id]);
  const unread = (notes.data ?? []).filter((item) => !item.readAt).length;
  const chats = useQuery(() => (user ? api.listChats() : Promise.resolve([])), [epoch, user?.id]);
  const reloadChats = chats.reload;
  const unreadChats = totalUnread(chats.data ?? []);
  // Back from a conversation, the dot reflects what was just read.
  useFocusEffect(
    useCallback(() => {
      reloadChats();
    }, [reloadChats]),
  );

  const upcoming = useMemo(
    () => (events.data ?? []).filter((event) => sport === 'all' || event.sport === sport).slice(0, 8),
    [events.data, sport],
  );
  const feed = useMemo(() => cityFeed(posts.data ?? [], city, seed), [posts.data, city, seed]);
  const openClubs = useMemo(() => (clubs.data ?? []).filter((club) => !club.myRole).slice(0, 6), [clubs.data]);

  async function act(id: string, run: () => Promise<unknown>) {
    setBusy(id);
    setNotice(null);
    try {
      await run();
      posts.reload();
      clubs.reload();
    } catch (reason) {
      setNotice(reason instanceof Error ? reason.message : 'That did not go through. Try again.');
    } finally {
      setBusy(null);
    }
  }

  return (
    <Screen>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            tintColor={colors.link}
            refreshing={posts.loading && Boolean(posts.data)}
            onRefresh={() => {
              setSeed(Date.now());
              posts.reload();
              events.reload();
            }}
          />
        }
      >
        <View style={styles.top}>
          <Wordmark />
          <View style={styles.topRight}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={unreadChats ? `Messages, ${unreadChats} unread` : 'Messages'}
              onPress={() => requireAuth(() => router.push('/(main)/chats'))}
              style={styles.bell}
            >
              <Ionicons name="chatbubble-ellipses-outline" size={22} color={colors.text} />
              {unreadChats ? <View style={styles.dot} /> : null}
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={unread ? `Notifications, ${unread} unread` : 'Notifications'}
              onPress={() => requireAuth(() => router.push('/(main)/inbox'))}
              style={styles.bell}
            >
              <Ionicons name="notifications-outline" size={22} color={colors.text} />
              {unread ? (
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>{unread}</Text>
                </View>
              ) : null}
            </Pressable>
          </View>
        </View>

        <CitySwitch city={city} onChange={setCity} />

        <View style={styles.ask}>
          <View style={styles.askMark} pointerEvents="none">
            <WaveMark width={260} color="rgba(190, 230, 57, 0.14)" />
          </View>
          <Text style={styles.askKicker}>Move together</Text>
          <Text style={styles.askTitle}>Looking for people to move with?</Text>
          <Text style={styles.askBody}>Ask for company on a short run, or tell {CITY_LABEL[city]} your group has room for joiners.</Text>
          <View style={styles.askRow}>
            <View style={styles.grow}>
              <Button label="Invite people" onPress={() => requireAuth(() => router.push('/(main)/create?kind=invite'))} />
            </View>
            <View style={styles.grow}>
              <Button label="Host an event" tone="soft" onPress={() => requireAuth(() => router.push('/(main)/create?kind=event'))} />
            </View>
          </View>
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Find a partner. See players nearby who want a game."
          onPress={() => requireAuth(() => router.push('/(main)/partners'))}
          style={styles.partner}
        >
          <View style={styles.partnerIcon}>
            <Ionicons name="radio-outline" size={22} color={colors.limeInk} />
          </View>
          <View style={styles.grow}>
            <Text style={styles.partnerTitle}>Find a partner</Text>
            <Text style={styles.meta}>Players nearby who want a game. They see a rough distance, never where you are.</Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color={colors.brand} />
        </Pressable>

        <View style={styles.panel}>
          <View style={styles.sectionHead}>
            <Text style={styles.section}>Upcoming in {CITY_LABEL[city]}</Text>
            <Text accessibilityRole="link" style={styles.link} onPress={() => router.push('/(main)/(tabs)/discover')}>
              See all
            </Text>
          </View>
          <Select label="Pick a sport" value={sport} options={SPORT_OPTIONS} onValue={(next) => setSport(next as Sport | 'all')} />
          {events.loading && !events.data ? <LoadingState label="Loading events" /> : null}
          {events.error ? <ErrorState message={events.error} onRetry={events.reload} /> : null}
          {!events.loading && !events.error && upcoming.length === 0 ? (
            <Text style={styles.empty}>
              No {sport === 'all' ? '' : `${SPORT_LABEL[sport].toLowerCase()} `}events in {CITY_LABEL[city]} yet. Host one, and it shows up here.
            </Text>
          ) : null}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.rail}>
            {upcoming.map((event) => (
              <TicketCard key={event.id} compact event={event} onPress={() => router.push(`/(main)/event/${event.id}`)} />
            ))}
          </ScrollView>
        </View>

        {openClubs.length > 0 ? (
          <View style={styles.block}>
            <Text style={styles.section}>Groups looking for people</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.rail}>
              {openClubs.map((club) => (
                <View key={club.id} style={styles.club}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`${club.name}, ${club.memberCount} members`}
                    onPress={() => router.push(`/(main)/community/${club.id}`)}
                  >
                    <RemoteImage url={club.bannerUrl} style={styles.clubPhoto} label={`${club.name} banner`} />
                    <View style={styles.clubBody}>
                      <Text style={styles.eventTitle} numberOfLines={1}>{club.name}</Text>
                      <Text style={styles.meta}>
                        {SPORT_LABEL[club.sport]} · {club.memberCount} {club.memberCount === 1 ? 'member' : 'members'}
                      </Text>
                    </View>
                  </Pressable>
                  <View style={styles.clubJoin}>
                    <Button
                      label="Join"
                      tone="soft"
                      accessibilityLabel={`Join ${club.name}`}
                      disabled={busy === club.id}
                      onPress={() => requireAuth(() => void act(club.id, () => api.joinCommunity(club.id)))}
                    />
                  </View>
                </View>
              ))}
            </ScrollView>
          </View>
        ) : null}

        <View style={styles.sectionHead}>
          <View>
            <Text style={styles.section}>Around {CITY_LABEL[city]}</Text>
            <Text style={styles.meta}>Posts from people and groups, in a random order.</Text>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel="Shuffle the feed" onPress={() => setSeed(Date.now())} style={styles.shuffle}>
            <Ionicons name="shuffle" size={16} color={colors.text} />
            <Text style={styles.shuffleText}>Shuffle</Text>
          </Pressable>
        </View>
        {notice ? <Text accessibilityRole="alert" style={styles.notice}>{notice}</Text> : null}
        {posts.loading && !posts.data ? <LoadingState label="Loading the feed" /> : null}
        {posts.error ? <ErrorState message={posts.error} onRetry={posts.reload} /> : null}
        {!posts.loading && !posts.error && feed.length === 0 ? (
          <EmptyState title={`Nothing posted in ${CITY_LABEL[city]} yet`} body="Start it off. Ask people to join you, or share what your group is up to." />
        ) : null}
        {feed.map((post) => (
          <FeedCard
            key={post.id}
            post={post}
            viewerId={user?.id ?? null}
            busy={busy === post.id}
            onOpen={() => router.push(`/(main)/post/${post.id}`)}
            onAuthor={() => router.push(`/(main)/user/${post.authorId}`)}
            onCommunity={post.communityId ? () => router.push(`/(main)/community/${post.communityId}`) : undefined}
            onCheer={() => requireAuth(() => void act(post.id, () => api.react(post.id, 'heart')))}
            onJoin={() => requireAuth(() => void act(post.id, () => api.toggleJoinPost(post.id)))}
          />
        ))}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, paddingBottom: 128, gap: 16 },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  topRight: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  demo: { ...text(12, '700', colors.muted), borderWidth: 1, borderColor: colors.line, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3 },
  bell: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bgRaised, borderWidth: 1, borderColor: colors.line },
  badge: { position: 'absolute', top: 4, right: 2, minWidth: 18, height: 18, borderRadius: 9, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  badgeText: { ...text(12, '800', colors.primaryInk) },
  dot: { position: 'absolute', top: 9, right: 9, width: 10, height: 10, borderRadius: 5, backgroundColor: colors.primary, borderWidth: 2, borderColor: colors.bgRaised },
  ask: { backgroundColor: colors.panel, borderWidth: 1, borderColor: colors.panelLine, borderRadius: 24, padding: 18, gap: 10, overflow: 'hidden' },
  askTitle: { ...heading(32, colors.onDark) },
  askKicker: { ...kicker(colors.primary) },
  askMark: { position: 'absolute', right: -40, bottom: -6 },
  askBody: { ...text(14, '400', colors.onDarkMuted), lineHeight: 20 },
  askRow: { flexDirection: 'row', gap: 8, marginTop: 4 },
  grow: { flex: 1 },
  partner: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.bgRaised, borderRadius: 20, borderWidth: 1, borderColor: colors.line, padding: 14, ...lift },
  partnerIcon: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.lime, alignItems: 'center', justifyContent: 'center' },
  partnerTitle: { ...text(16, '800') },
  panel: { gap: 12 },
  block: { gap: 10 },
  sectionHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 },
  section: { ...heading(26) },
  link: { ...text(14, '700', colors.link), paddingVertical: 6 },
  empty: { ...text(14, '500', colors.muted), lineHeight: 20 },
  rail: { gap: 14, paddingRight: 4, paddingVertical: 6 },
  event: { width: 226, backgroundColor: colors.bgRaised, borderRadius: 18, borderWidth: 1, borderColor: colors.line, overflow: 'hidden' },
  eventPhoto: { width: '100%', height: 128 },
  eventSport: { ...text(12, '700', colors.text), position: 'absolute', top: 10, left: 10, backgroundColor: colors.lime, borderRadius: 999, overflow: 'hidden', paddingHorizontal: 8, paddingVertical: 3 },
  eventBody: { padding: 12, gap: 3 },
  eventTitle: { ...text(16, '700'), lineHeight: 21 },
  eventWhen: { ...text(13, '700', colors.link) },
  meta: { ...text(13, '500', colors.muted), lineHeight: 18 },
  club: { width: 210, backgroundColor: colors.bgRaised, borderRadius: 22, borderWidth: 1, borderColor: colors.line, overflow: 'hidden' },
  clubPhoto: { width: '100%', height: 84 },
  clubBody: { paddingHorizontal: 12, paddingTop: 10, gap: 3 },
  clubJoin: { padding: 12, paddingTop: 8 },
  shuffle: { flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderColor: colors.line, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8 },
  shuffleText: { ...text(13, '700') },
  notice: { ...text(14, '600', colors.danger) },
});
