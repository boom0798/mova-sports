import { GroupKindBadge } from '../../../src/ui/groups';
import { router } from 'expo-router';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { CITY_LABEL, SPORT_LABEL } from '../../../src/domain/sports';
import { useApp } from '../../../src/state/AppContext';
import { useAuthGate } from '../../../src/state/AuthGate';
import { useQuery } from '../../../src/state/useQuery';
import { Button, Card, CitySwitch, EmptyState, ErrorState, IconButton, LoadingState, Pill, Screen, SportChips } from '../../../src/ui/components';
import { colors, text, heading } from '../../../src/ui/theme';

export default function Explore() {
  const { api, city, setCity, sport, setSport, epoch, user } = useApp();
  const { requireAuth } = useAuthGate();
  const communities = useQuery(() => api.listCommunities({ city, sport }), [city, sport, epoch, user?.id]);

  return (
    <Screen>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl tintColor={colors.link} refreshing={communities.loading && !!communities.data} onRefresh={communities.reload} />}
      >
        <View style={styles.top}>
          <Text style={styles.title}>Communities</Text>
          <IconButton label="Start one" onPress={() => requireAuth(() => router.push('/(main)/community/new'))} />
        </View>
        <Text style={styles.lead}>Clubs with a home city, one sport, and people who actually show up.</Text>
        <CitySwitch city={city} onChange={setCity} />
        <SportChips sport={sport} onChange={setSport} />
        {communities.loading && !communities.data ? <LoadingState label="Loading communities" /> : null}
        {communities.error ? <ErrorState message={communities.error} onRetry={communities.reload} /> : null}
        {communities.data && communities.data.length === 0 ? (
          <EmptyState title="No club here yet" body="Start one for this city and sport. You become the owner." />
        ) : null}
        <View style={styles.list}>
          {communities.data?.map((community) => (
            <Card key={community.id} onPress={() => router.push(`/(main)/community/${community.id}`)} label={community.name}>
              <View style={styles.row}>
                <Text style={styles.name}>{community.name}</Text>
                <Pill label={community.myRole ? community.myRole : community.requested ? 'Requested' : community.joinPolicy === 'request' ? 'Ask to join' : 'Open'} />
              </View>
              <Text style={styles.meta}>
                {CITY_LABEL[community.city]} · {SPORT_LABEL[community.sport]} · {community.memberCount} members
              </Text>
              <Text style={styles.body}>{community.description}</Text>
              {community.kind !== 'club' ? <GroupKindBadge kind={community.kind} /> : null}
              {community.myRole || community.requested ? null : (
                <Button
                  label={community.joinPolicy === 'request' ? 'Ask to join' : 'Join'}
                  onPress={() => requireAuth(() => void api.joinCommunity(community.id).then(() => communities.reload()))}
                />
              )}
            </Card>
          ))}
        </View>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 12, paddingBottom: 32 },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { ...heading(34) },
  lead: { ...text(14, '400', colors.muted), lineHeight: 20 },
  list: { gap: 12 },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: 8, alignItems: 'center' },
  name: { ...text(16, '700'), flex: 1 },
  meta: { ...text(12, '600', colors.link) },
  body: { ...text(14), lineHeight: 20 },
});
