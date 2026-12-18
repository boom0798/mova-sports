import { router } from 'expo-router';
import { useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { distanceKmFromGpx } from '../../../src/domain/gpx';
import { dateStrip, dayKey, weeklyStats } from '../../../src/domain/meetups';
import { CITY_LABEL, SPORT_LABEL } from '../../../src/domain/sports';
import { badges, weeklyStreak } from '../../../src/domain/streaks';
import { useApp } from '../../../src/state/AppContext';
import { useQuery } from '../../../src/state/useQuery';
import { Avatar, Button, QueryStatus, Screen, Wordmark } from '../../../src/ui/components';
import { RemoteImage } from '../../../src/ui/meetups';
import { BadgeGrid, StreakCard } from '../../../src/ui/streaks';
import { colors, text, heading, kicker, lift } from '../../../src/ui/theme';

export default function Profile() {
  const { api, user, epoch, refresh } = useApp();
  const events = useQuery(() => api.listEvents({ city: 'all', sport: 'all', when: 'upcoming' }), [epoch, user?.id]);
  const past = useQuery(() => api.listEvents({ city: 'all', sport: 'all', when: 'past' }), [epoch, user?.id]);
  const posts = useQuery(() => api.listPosts({ city: 'all', sport: 'all', followingOnly: false }), [epoch, user?.id]);
  const gallery = useQuery(() => api.listGallery(), [epoch, user?.id]);
  const communities = useQuery(() => api.listCommunities({ city: 'all', sport: 'all' }), [epoch, user?.id]);
  const mine = useQuery(() => (user ? api.listPostsByAuthor(user.id) : Promise.resolve([])), [user?.id, epoch]);
  const counts = useQuery(() => (user ? api.followerCount(user.id) : Promise.resolve({ followers: 0, following: 0 })), [user?.id, epoch]);
  const [distanceNote, setDistanceNote] = useState<string | null>(null);
  const [busyImport, setBusyImport] = useState(false);

  if (!user) {
    return (
      <Screen>
        <ScrollView contentContainerStyle={styles.guest}>
          <Wordmark />
          <Text style={styles.page}>You</Text>
          <Text style={styles.guestLead}>Browse the Davao Region without an account. Create one when you want to join a group, RSVP, book a court, or post.</Text>
          <Button label="Create an account" onPress={() => router.push('/sign-up')} />
          <Button label="Sign in" tone="soft" onPress={() => router.push('/sign-in')} />
        </ScrollView>
      </Screen>
    );
  }

  const mineUpcoming = (events.data ?? []).filter((event) => event.hostId === user.id || event.myStatus === 'going');
  const hosted = (events.data ?? []).filter((event) => event.hostId === user.id);
  const chips = dateStrip(new Date(), 7);
  const dotted = new Set(mineUpcoming.map((event) => dayKey(event.startsAt, event.timezone)));
  const attended = (past.data ?? []).filter((event) => event.myStatus === 'going').length;
  const uploads = (gallery.data ?? []).filter((item) => item.ownerId === user.id).length;
  const activityPosts = (posts.data ?? []).filter((post) => post.kind === 'activity' && post.authorId === user.id);
  const stats = weeklyStats({
    userId: user.id,
    now: new Date(),
    clubCount: (communities.data ?? []).filter((community) => community.myRole).length,
    attendance: (past.data ?? [])
      .filter((event) => event.myStatus === 'going')
      .map((event) => ({ dayKey: dayKey(event.startsAt, event.timezone), userId: user.id, eventId: event.id })),
    activities: activityPosts.map((post) => ({ userId: user.id, createdAt: post.createdAt, distanceKm: post.distanceKm })),
  });
  const attendedEvents = (past.data ?? []).filter((event) => event.myStatus === 'going');
  const myActivities = (mine.data ?? []).filter((post) => post.kind === 'activity');
  const peopleMet = attendedEvents.reduce((sum, event) => sum + Math.max(event.goingCount - 1, 0), 0);
  const streak = weeklyStreak(
    [...attendedEvents.map((event) => dayKey(event.startsAt, event.timezone)), ...myActivities.map((post) => dayKey(post.createdAt))],
    new Date(),
  );
  const earnedList = badges({
    sessionsAttended: attendedEvents.length,
    sessionsHosted: new Set([...hosted, ...attendedEvents.filter((event) => event.hostId === user.id)].map((event) => event.id)).size,
    totalKm: myActivities.reduce((sum, post) => sum + (post.distanceKm ?? 0), 0),
    sports: [...attendedEvents.map((event) => event.sport), ...myActivities.map((post) => post.sport)],
    peopleMet,
    bestStreak: streak.best,
  });
  const earnedCount = earnedList.filter((badge) => badge.earned).length;
  const joined = user.createdAt ? new Date(user.createdAt).getFullYear() : '';
  const hasCover = Boolean(user.coverUrl);

  async function importGpx(file: File) {
    if (!user) return;
    setBusyImport(true);
    setDistanceNote(null);
    try {
      const xml = await file.text();
      const parsed = distanceKmFromGpx(xml);
      if (!parsed.ok) {
        setDistanceNote(parsed.error);
        return;
      }
      const title = parsed.name ? `Imported · ${parsed.name}` : `Imported from ${file.name}`;
      await api.createPost({
        city: user.city,
        sport: 'running',
        body: `${title}. ${parsed.distanceKm} km from a watch/GPX export. Self-logged, not a verified race result.`,
        communityId: null,
        mediaUrl: null,
        kind: 'activity',
        distanceKm: parsed.distanceKm,
        durationMinutes: null,
      });
      posts.reload();
      await refresh();
      setDistanceNote(`Added ${parsed.distanceKm} km from your GPX (${parsed.pointCount} points). It counts toward this week’s distance.`);
    } catch (reason) {
      setDistanceNote(reason instanceof Error ? reason.message : 'Could not import that file.');
    } finally {
      setBusyImport(false);
    }
  }

  function pickGpx() {
    if (Platform.OS !== 'web') {
      setDistanceNote('GPX import works in the browser for now. On phone builds, log the run or export a .gpx and open MOVA on web.');
      return;
    }
    const field = document.createElement('input');
    field.type = 'file';
    field.accept = '.gpx,application/gpx+xml,text/xml';
    field.setAttribute('aria-label', 'Import a GPX file from your watch');
    field.onchange = () => {
      const file = field.files?.[0];
      if (file) void importGpx(file);
    };
    field.click();
  }

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.page}>Profile</Text>
        <View style={styles.coverWrap}>
          {hasCover ? (
            <RemoteImage url={user.coverUrl} style={styles.cover} label="Profile cover" />
          ) : (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Choose a profile cover photo"
              onPress={() => router.push('/(main)/media?kind=cover')}
              style={styles.coverEmpty}
            >
              <Text style={styles.coverEmptyTitle}>No cover yet</Text>
              <Text style={styles.coverEmptyBody}>Pick a photo of a place you run, hike, or play.</Text>
            </Pressable>
          )}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={hasCover ? 'Edit cover photo' : 'Add cover photo'}
            onPress={() => router.push('/(main)/media?kind=cover')}
            style={styles.editCover}
          >
            <Text style={styles.editCoverText}>{hasCover ? 'Edit cover' : 'Add cover'}</Text>
          </Pressable>
        </View>
        <View style={styles.identity}>
          <Avatar name={user.displayName} color={user.avatarColor} imageUrl={user.avatarUrl} size={84} />
          <View style={styles.flex}>
            <Text style={styles.name}>{user.displayName}</Text>
            <Text style={styles.meta}>@{user.username}</Text>
            <Text style={styles.meta}>
              {counts.data?.followers ?? 0} followers · {counts.data?.following ?? 0} following
              {joined ? ` · Joined ${joined}` : ''}
            </Text>
          </View>
        </View>
        <View style={styles.row}>
          <Button label="Edit profile" tone="ghost" onPress={() => router.push('/(main)/settings')} />
          <Button label="Change photo" tone="ghost" onPress={() => router.push('/(main)/media?kind=avatar')} />
          <Button label="My passes" icon="ticket-outline" tone="ghost" onPress={() => router.push('/(main)/passes')} />
          <Button label="My bookings" tone="ghost" onPress={() => router.push('/(main)/(tabs)/courts')} />
        </View>
        {user.accountType === 'court_owner' ? (
          <View style={styles.owner}>
            <Text style={styles.ownerTitle}>Court owner account</Text>
            <Text style={styles.ownerBody}>Manage bookings, open hours, and your court listings.</Text>
            <Button label="Open court dashboard" tone="soft" onPress={() => router.push('/(main)/owner')} />
          </View>
        ) : null}
        <QueryStatus queries={[events, past, posts, mine, gallery, communities, counts]} label="Loading your stats" />
        <Text style={styles.section}>Summary</Text>
        <View style={styles.grid}>
          <Stat label="Meetups attended" value={String(attended)} />
          <Stat label="Meetups hosted" value={String(hosted.length)} />
          <Stat
            label="People met"
            value={String(peopleMet)}
          />
          <Stat label="Uploaded media" value={String(uploads)} />
        </View>
        <Text style={styles.section}>Streak</Text>
        <StreakCard streak={streak} />
        <View style={styles.badgeHead}>
          <Text style={styles.section}>Badges</Text>
          <Text style={styles.badgeCount}>
            {earnedCount} of {earnedList.length} earned
          </Text>
        </View>
        <BadgeGrid items={earnedList} />
        <Text style={styles.section}>About</Text>
        <Text style={styles.about}>{user.bio || 'Add a short bio in Edit profile.'}</Text>
        <Text style={styles.meta}>
          {user.showCity ? CITY_LABEL[user.city] : 'City hidden'} · {user.sports.map((sport) => SPORT_LABEL[sport]).join(' · ') || 'No sports yet'}
        </Text>
        <Text style={styles.section}>Coming up</Text>
        <View style={styles.week}>
          {chips.map((chip) => (
            <View key={chip.key} style={styles.day}>
              <Text style={styles.dayLabel}>{chip.label.split(' ')[0]}</Text>
              <Text style={[styles.dayNum, dotted.has(chip.key) && styles.dayOn]}>{chip.label.split(' ')[1]}</Text>
              {dotted.has(chip.key) ? <View style={styles.dot} /> : <View style={styles.dotEmpty} />}
            </View>
          ))}
        </View>
        {mineUpcoming.slice(0, 3).map((event) => (
          <Text key={event.id} style={styles.session} onPress={() => router.push(`/(main)/event/${event.id}`)}>
            {event.title} · {SPORT_LABEL[event.sport]}
          </Text>
        ))}
        <Text style={styles.section}>Weekly stats</Text>
        <View style={styles.grid}>
          <Stat label="Clubs" value={String(stats.clubs)} />
          <Stat label="Sessions" value={String(stats.sessions)} />
          <Stat label="Active days" value={String(stats.activeDays)} />
          <Stat label="Distance" value={`${stats.distanceKm} km`} />
        </View>
        <View style={styles.distanceCard}>
          <Text style={styles.distanceTitle}>How distance is counted</Text>
          <Text style={styles.distanceBody}>
            This week’s km is the sum of your activity posts. Log a run yourself, or import a GPX file from your watch. MOVA does not invent verified race results, and phone GPS or Strava are not connected yet.
          </Text>
          <View style={styles.row}>
            <Button label="Log a run" onPress={() => router.push('/(main)/create?kind=activity')} />
            <Button label={busyImport ? 'Importing…' : 'Import GPX from watch'} tone="soft" disabled={busyImport} onPress={pickGpx} />
          </View>
          <View style={styles.sourceList}>
            <SourceRow title="Log yourself" body="Works now. Type the km when you post an activity." ready />
            <SourceRow title="Watch / GPX file" body="Works now. Export a route from Garmin, Coros, Apple Watch, or similar as .gpx." ready />
            <SourceRow title="Phone tracking" body="Coming on the native phone app. Browser MOVA cannot read continuous GPS yet." />
            <SourceRow title="Strava" body="Not connected yet. When it ships, it will be opt-in and clearly labeled as Strava data." />
          </View>
          {distanceNote ? <Text accessibilityRole="text" style={styles.distanceNote}>{distanceNote}</Text> : null}
        </View>
        <Text style={styles.section}>Events hosted</Text>
        {hosted.length === 0 ? <Text style={styles.meta}>You have not hosted an upcoming session.</Text> : null}
        {hosted.map((event) => (
          <Text key={event.id} style={styles.session} onPress={() => router.push(`/(main)/event/${event.id}`)}>
            {event.title}
          </Text>
        ))}
        <View style={styles.row}>
          <Button label="Settings" tone="ghost" onPress={() => router.push('/(main)/settings')} />
          <Button label="Board" tone="ghost" onPress={() => router.push('/(main)/(tabs)/rankings')} />
        </View>
      </ScrollView>
    </Screen>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

function SourceRow({ title, body, ready = false }: { title: string; body: string; ready?: boolean }) {
  return (
    <View style={styles.sourceRow}>
      <Text style={styles.sourceTitle}>
        {title}
        {ready ? ' · ready' : ' · later'}
      </Text>
      <Text style={styles.sourceBody}>{body}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badgeHead: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' },
  badgeCount: { ...text(13, '700', colors.brand) },
  content: { padding: 16, paddingBottom: 120, gap: 10 },
  guest: { padding: 20, paddingBottom: 120, gap: 14 },
  guestLead: { ...text(16), lineHeight: 23 },
  page: { ...kicker(colors.brand), textAlign: 'center' },
  coverWrap: { borderRadius: 24, overflow: 'hidden', backgroundColor: colors.bgSunken, borderWidth: 1, borderColor: colors.line },
  cover: { width: '100%', height: 170 },
  coverEmpty: { width: '100%', height: 150, alignItems: 'flex-start', justifyContent: 'center', padding: 16, gap: 4 },
  coverEmptyTitle: { ...text(16, '700') },
  coverEmptyBody: { ...text(13, '500', colors.muted), lineHeight: 18, maxWidth: 220 },
  editCover: {
    position: 'absolute',
    right: 10,
    top: 10,
    zIndex: 2,
    backgroundColor: 'rgba(10, 11, 10, 0.7)',
    borderRadius: 999,
    overflow: 'hidden',
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  editCoverText: { ...text(13, '700', colors.onDark) },
  identity: { flexDirection: 'row', gap: 12, alignItems: 'flex-start', marginTop: -38, paddingHorizontal: 8 },
  flex: { flex: 1, gap: 2, paddingTop: 34 },
  name: { ...heading(32) },
  meta: { ...text(13, '500', colors.muted) },
  row: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  section: { ...heading(24), marginTop: 12 },
  about: { ...text(15), lineHeight: 22 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  stat: { width: '48%', backgroundColor: colors.bgRaised, borderRadius: 20, borderWidth: 1, borderColor: colors.line, padding: 14, gap: 2, ...lift },
  statValue: { ...heading(40, colors.brand) },
  statLabel: { ...kicker() },
  week: { flexDirection: 'row', justifyContent: 'space-between' },
  day: { alignItems: 'center', gap: 4 },
  dayLabel: { ...text(12, '600', colors.muted) },
  dayNum: { ...text(14, '700') },
  dayOn: { backgroundColor: colors.primary, color: colors.primaryInk, borderRadius: 8, overflow: 'hidden', paddingHorizontal: 6 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.brand },
  dotEmpty: { width: 6, height: 6 },
  session: { ...text(15, '700'), backgroundColor: colors.bgRaised, borderRadius: 16, borderWidth: 1, borderColor: colors.line, padding: 12 },
  distanceCard: { backgroundColor: colors.bgRaised, borderWidth: 1, borderColor: colors.line, borderRadius: 22, padding: 16, gap: 10 },
  distanceTitle: { ...text(16, '700') },
  distanceBody: { ...text(14, '400', colors.muted), lineHeight: 20 },
  distanceNote: { ...text(13, '600', colors.link), lineHeight: 18 },
  sourceList: { gap: 8 },
  sourceRow: { backgroundColor: colors.bgRaised, borderRadius: 14, borderWidth: 1, borderColor: colors.line, padding: 12, gap: 4 },
  sourceTitle: { ...text(14, '700') },
  sourceBody: { ...text(13, '500', colors.muted), lineHeight: 18 },
  owner: { backgroundColor: colors.panel, borderWidth: 1, borderColor: colors.panelLine, borderRadius: 20, padding: 16, gap: 8 },
  ownerTitle: { ...heading(24, colors.onDark) },
  ownerBody: { ...text(14, '400', colors.onDarkMuted), lineHeight: 20 },
});
