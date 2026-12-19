import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { CITY_LABEL, SPORT_LABEL } from '../../../src/domain/sports';
import { useApp } from '../../../src/state/AppContext';
import { useAuthGate } from '../../../src/state/AuthGate';
import { useQuery } from '../../../src/state/useQuery';
import { Avatar, Button, EmptyState, ErrorState, LoadingState, Pill, Screen } from '../../../src/ui/components';
import { GroupDetails, GroupKindBadge } from '../../../src/ui/groups';
import { RemoteImage } from '../../../src/ui/meetups';
import { colors, text, heading } from '../../../src/ui/theme';
import type { CommunityRole } from '../../../src/domain/types';

export default function CommunityScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { api, epoch, user } = useApp();
  const { requireAuth } = useAuthGate();
  const community = useQuery(() => api.getCommunity(id), [id, epoch]);
  const members = useQuery(() => api.listMembers(id), [id, epoch]);
  const events = useQuery(() => api.listEvents({ city: 'all', sport: 'all', when: 'upcoming' }), [epoch]);
  const item = community.data;
  const manages = item?.myRole === 'owner' || item?.myRole === 'moderator';
  const requests = useQuery(() => (manages ? api.listJoinRequests(id) : Promise.resolve([])), [id, epoch, manages]);
  const [message, setMessage] = useState<string | null>(null);
  const upcoming = (events.data ?? []).filter((event) => event.communityId === id);

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        {community.loading && !item ? <LoadingState label="Loading community" /> : null}
        {community.error ? <ErrorState message={community.error} onRetry={community.reload} /> : null}
        {!community.loading && !item ? <EmptyState title="Community not found" body="It may have been removed." /> : null}
        {item ? (
          <>
            <RemoteImage url={item.bannerUrl} style={styles.banner} label={`${item.name} banner`} />
            {(item.myRole === 'owner' || item.myRole === 'moderator') ? (
              <Button label="Edit banner" tone="ghost" onPress={() => router.push(`/(main)/media?kind=community&id=${item.id}`)} />
            ) : null}
            <GroupKindBadge kind={item.kind} />
            <Text style={styles.title}>{item.name}</Text>
            <Text style={styles.meta}>
              {CITY_LABEL[item.city]} · {SPORT_LABEL[item.sport]} · {item.memberCount} {item.memberCount === 1 ? 'member' : 'members'}
            </Text>
            <Text style={styles.body}>{item.description}</Text>
            <GroupDetails group={item} />
            {item.myRole ? <Pill label={`You are ${item.myRole}`} /> : null}
            <View style={styles.row}>
              {item.myRole ? (
                <Button label="Leave" tone="ghost" onPress={() => requireAuth(() => void api.leaveCommunity(id).then(() => community.reload()).catch(() => community.reload()))} />
              ) : item.requested ? (
                <Button
                  label="Request sent · take back"
                  tone="soft"
                  onPress={() => requireAuth(() => void api.cancelJoinRequest(id).then(() => {
                    setMessage('Your request was taken back.');
                    community.reload();
                  }))}
                />
              ) : (
                <Button
                  label={item.joinPolicy === 'request' ? 'Ask to join' : 'Join'}
                  onPress={() =>
                    requireAuth(() =>
                      void api
                        .joinCommunity(id)
                        .then((result) => {
                          setMessage(result === 'requested' ? `Request sent. An organizer of ${item.name} will let you in.` : `You joined ${item.name}.`);
                          community.reload();
                          members.reload();
                        })
                        .catch((reason: unknown) => setMessage(reason instanceof Error ? reason.message : 'Could not join.')),
                    )
                  }
                />
              )}
            </View>
            {message ? <Text style={styles.message}>{message}</Text> : null}
            {manages && (requests.data ?? []).length > 0 ? (
              <View style={styles.requests}>
                <Text style={styles.heading}>Asking to join ({(requests.data ?? []).length})</Text>
                {(requests.data ?? []).map((person) => (
                  <View key={person.id} style={styles.request}>
                    <Avatar name={person.displayName} color={person.avatarColor} imageUrl={person.avatarUrl} size={36} />
                    <Text style={[styles.name, styles.flex]} onPress={() => router.push(`/(main)/user/${person.id}`)}>
                      {person.displayName}
                    </Text>
                    <Button
                      label="Let in"
                      onPress={() => void api.answerJoinRequest(id, person.id, true).then(() => {
                        setMessage(`${person.displayName} is now a member.`);
                        requests.reload();
                        members.reload();
                        community.reload();
                      })}
                    />
                    <Button label="Decline" tone="ghost" onPress={() => void api.answerJoinRequest(id, person.id, false).then(() => requests.reload())} />
                  </View>
                ))}
              </View>
            ) : null}
            <Text style={styles.heading}>Upcoming</Text>
            {upcoming.length === 0 ? <Text style={styles.meta}>No upcoming sessions in this club.</Text> : null}
            {upcoming.map((event) => (
              <Button key={event.id} label={event.title} tone="ghost" onPress={() => router.push(`/(main)/event/${event.id}`)} />
            ))}
            <Text style={styles.heading}>Members</Text>
            {members.data?.map((member) => (
              <View key={member.userId} style={styles.member}>
                <Text style={styles.name} onPress={() => router.push(`/(main)/user/${member.userId}`)}>
                  {member.profile.displayName}
                </Text>
                <Text style={styles.meta}>{member.role}</Text>
                {item.myRole === 'owner' && member.userId !== user?.id ? (
                  <View style={styles.row}>
                    {(['moderator', 'member'] as CommunityRole[]).map((role) => (
                      <Button
                        key={role}
                        label={role}
                        tone="ghost"
                        onPress={() => void api.setMemberRole(id, member.userId, role).then(() => members.reload())}
                      />
                    ))}
                    <Button label="Remove" tone="danger" onPress={() => void api.setMemberRole(id, member.userId, 'remove').then(() => members.reload())} />
                  </View>
                ) : null}
              </View>
            ))}
          </>
        ) : null}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 10, paddingBottom: 40 },
  title: { ...heading(32) },
  banner: { width: '100%', height: 140, borderRadius: 18, backgroundColor: colors.bgSunken },
  meta: { ...text(13, '500', colors.muted) },
  body: { ...text(15), lineHeight: 22 },
  heading: { ...text(16, '700'), marginTop: 8 },
  row: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  member: { gap: 4, paddingVertical: 6, borderTopWidth: 1, borderTopColor: colors.line },
  name: { ...text(15, '700') },
  flex: { flex: 1 },
  message: { ...text(14, '600', colors.link) },
  requests: { gap: 8, backgroundColor: colors.bgRaised, borderRadius: 18, borderWidth: 1, borderColor: colors.line, padding: 12 },
  request: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
});
