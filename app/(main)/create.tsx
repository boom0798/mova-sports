import { PAID_FEATURES } from '../../src/domain/features';
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text } from 'react-native';
import { hourLabel, nextDays } from '../../src/domain/courts';
import { downpaymentSplit } from '../../src/domain/fees';
import { destinationLabel, formatPhp, meetLabel } from '../../src/domain/invites';
import { PRICING_OPTIONS, type PricingType } from '../../src/domain/pricing';
import { SPORT_LABEL } from '../../src/domain/sports';
import { TIMEZONES, parseWallInput } from '../../src/domain/time';
import { SPORTS, type City, type Sport } from '../../src/domain/types';
import { useApp } from '../../src/state/AppContext';
import { useAuthGate } from '../../src/state/AuthGate';
import { useQuery } from '../../src/state/useQuery';
import { Button, CitySwitch, Field, Screen, Select } from '../../src/ui/components';
import { PhotoField } from '../../src/ui/photo';
import { colors, text } from '../../src/ui/theme';

type Kind = 'post' | 'invite' | 'event' | 'activity';

const KINDS: { value: Kind; label: string }[] = [
  { value: 'invite', label: 'Invite people to join me' },
  { value: 'event', label: 'Host an event' },
  { value: 'post', label: 'Share a post' },
  { value: 'activity', label: 'Log an activity' },
];

const TIMES = Array.from({ length: 36 }, (_, index) => {
  const hour = 4 + Math.floor(index / 2);
  const half = index % 2 === 1;
  return {
    value: `${String(hour).padStart(2, '0')}:${half ? '30' : '00'}`,
    label: half ? hourLabel(hour).replace(':00', ':30') : hourLabel(hour),
  };
});

const HELP: Record<Kind, string> = {
  invite: 'Ask for company. Say what you are doing, when, and where to meet. People nearby can join with one tap, and you are told who is coming.',
  event: 'A session with a set capacity. People reserve a spot, and a waitlist opens when it is full.',
  post: 'An update for your city or your group.',
  activity: 'A run, hike, or game you did. Type the km yourself, or import a GPX from your watch on Profile. This is self-logged, not a verified race result.',
};

const MEET_HINT: Record<Sport, string> = {
  hiking: 'Where the ride leaves, like Tagum Overland Terminal',
  running: 'Where the run starts, like the plaza flagpole',
  pickleball: 'Which court',
  basketball: 'Which court',
  zumba: 'Which venue',
  step_dance: 'Which venue',
};

function downpaymentHelp(raw: string): string {
  const amount = Number(raw);
  if (!raw.trim() || !Number.isFinite(amount) || amount <= 0) {
    return 'Players pay this to hold their spot. MOVA keeps 10% of each downpayment. Leave it empty for free joining.';
  }
  const split = downpaymentSplit(amount);
  return `Each player pays ${formatPhp(split.downpayment)}. You get ${formatPhp(split.organizerGets)} and MOVA keeps ${formatPhp(split.commission)} (10%).`;
}

export default function Create() {
  const params = useLocalSearchParams<{ kind?: string }>();
  const { api, user, city: selectedCity } = useApp();
  const { requireAuth } = useAuthGate();
  const communities = useQuery(() => api.listCommunities({ city: 'all', sport: 'all' }), [user?.id]);
  const days = useMemo(() => nextDays(new Date(), 21), []);
  const start = KINDS.some((item) => item.value === params.kind) ? (params.kind as Kind) : 'invite';
  const [kind, setKind] = useState<Kind>(start);
  const [distance, setDistance] = useState('');
  const [minutes, setMinutes] = useState('');
  const [price, setPrice] = useState('');
  const [pricingType, setPricingType] = useState<PricingType>('free');
  const [format, setFormat] = useState('social');
  const [city, setCity] = useState<City>(selectedCity);
  const [sport, setSport] = useState<Sport>(user?.sports[0] ?? 'running');
  const [body, setBody] = useState('');
  const [media, setMedia] = useState('');
  const [title, setTitle] = useState('');
  const [day, setDay] = useState(days[1]?.value ?? days[0]?.value ?? '');
  const [time, setTime] = useState('06:00');
  const [zone, setZone] = useState<(typeof TIMEZONES)[number]>('Asia/Manila');
  const [place, setPlace] = useState('');
  const [address, setAddress] = useState('');
  const [capacity, setCapacity] = useState('12');
  const [destination, setDestination] = useState('');
  const [spotLimit, setSpotLimit] = useState('');
  const [downpayment, setDownpayment] = useState('');
  const [communityId, setCommunityId] = useState('none');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const mine = (communities.data ?? []).filter((item) => item.myRole);
  const community = communityId === 'none' ? null : communityId;

  if (!user) {
    return (
      <Screen>
        <ScrollView contentContainerStyle={styles.content}>
          <Text style={styles.help}>Create an account to invite people, host an event, share a post, or log an activity.</Text>
          <Button label="Create an account" onPress={() => router.push('/sign-up')} />
          <Button label="Sign in" tone="soft" onPress={() => router.push('/sign-in')} />
          <Button label="Keep browsing" tone="ghost" onPress={() => router.back()} />
        </ScrollView>
      </Screen>
    );
  }

  function submit() {
    if (!requireAuth()) return;
    setBusy(true);
    setError(null);
    let run: Promise<string>;
    try {
      const when = parseWallInput(`${day} ${time}`, kind === 'event' ? zone : 'Asia/Manila').toISOString();
      run =
        kind === 'event'
          ? api
              .createEvent({
                title,
                sport,
                city,
                description: body,
                startsAt: when,
                timezone: zone,
                locationName: place,
                address,
                lat: null,
                lng: null,
                capacity: Number(capacity),
                communityId: community,
                coverUrl: media || null,
                format,
                pricePhp: pricingType !== 'free' && price.trim() ? Number(price) : null,
                pricingType,
                durationMinutes: minutes.trim() ? Number(minutes) : null,
              })
              .then((event) => `/(main)/event/${event.id}`)
          : api
              .createPost({
                city,
                sport,
                body,
                communityId: community,
                mediaUrl: media || null,
                kind: kind === 'activity' ? 'activity' : kind === 'invite' ? 'invite' : 'note',
                distanceKm: kind === 'activity' && distance.trim() ? Number(distance) : null,
                durationMinutes: kind === 'activity' && minutes.trim() ? Number(minutes) : null,
                inviteAt: kind === 'invite' ? when : null,
                invitePlace: place.trim() ? place : null,
                inviteDestination: kind === 'invite' && destination.trim() ? destination : null,
                spotLimit: kind === 'invite' && spotLimit.trim() ? Number(spotLimit) : null,
                downpaymentPhp: PAID_FEATURES && kind === 'invite' && downpayment.trim() ? Number(downpayment) : null,
              })
              .then((post) => (kind === 'invite' ? `/(main)/post/${post.id}` : 'back'));
    } catch (reason) {
      setBusy(false);
      setError(reason instanceof Error ? reason.message : 'Could not save that.');
      return;
    }
    void run
      .then((href) => {
        if (href === 'back') router.back();
        else router.replace(href);
      })
      .catch((reason: unknown) => setError(reason instanceof Error ? reason.message : 'Could not save that.'))
      .finally(() => setBusy(false));
  }

  const timed = kind === 'invite' || kind === 'event';
  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        <Select label="What would you like to do?" value={kind} options={KINDS} onValue={(next) => setKind(next as Kind)} />
        <Text style={styles.help}>{HELP[kind]}</Text>
        <Text style={styles.rowLabel}>City</Text>
        <CitySwitch city={city} onChange={setCity} />
        <Select
          label="Sport"
          value={sport}
          options={SPORTS.map((item) => ({ value: item, label: SPORT_LABEL[item] }))}
          onValue={(next) => setSport(next as Sport)}
        />
        {kind === 'event' ? <Field label="Event name" value={title} onChangeText={setTitle} placeholder="Sunday easy 5K" /> : null}
        {kind === 'activity' ? (
          <>
            <Field label="Distance (km)" keyboardType="decimal-pad" value={distance} onChangeText={setDistance} />
            <Field label="Minutes" keyboardType="number-pad" value={minutes} onChangeText={setMinutes} />
          </>
        ) : null}
        <Field
          label={kind === 'invite' ? 'What is the plan?' : kind === 'post' ? 'What’s happening?' : 'Details'}
          placeholder={kind === 'invite' ? 'Say what you plan to do, the pace or level, and who is welcome.' : undefined}
          value={body}
          onChangeText={setBody}
          multiline
          style={styles.area}
        />
        {timed ? (
          <>
            <Select label="Day" value={day} options={days} onValue={setDay} />
            <Select label="Time" value={time} options={TIMES} onValue={setTime} />
            <Field label={kind === 'invite' ? meetLabel(sport) : 'Place'} value={place} onChangeText={setPlace} placeholder={MEET_HINT[sport]} />
          </>
        ) : null}
        {kind === 'invite' && destinationLabel(sport) ? (
          <Field label={`${destinationLabel(sport)} (optional)`} value={destination} onChangeText={setDestination} placeholder={sport === 'hiking' ? 'Which trail or peak' : 'The loop or distance you will run'} />
        ) : null}
        {kind === 'invite' ? (
          <>
            <Field label="Spot limit (optional)" keyboardType="number-pad" value={spotLimit} onChangeText={setSpotLimit} placeholder="20" />
            <Text style={styles.help}>People see how many spots are taken, like 15/20. Leave it empty for no limit.</Text>
            {PAID_FEATURES ? (
              <>
                <Field label="Downpayment to secure a spot (optional, ₱)" keyboardType="number-pad" value={downpayment} onChangeText={setDownpayment} placeholder="200" />
                <Text style={styles.help}>{downpaymentHelp(downpayment)}</Text>
              </>
            ) : null}
          </>
        ) : null}
        {kind === 'post' || kind === 'activity' ? (
          <Field label="Location (optional)" value={place} onChangeText={setPlace} placeholder={kind === 'activity' ? 'Where you trained, like the coast road' : 'Where this happened'} />
        ) : null}
        {kind === 'event' ? (
          <>
            <Select
              label="Timezone"
              value={zone}
              options={TIMEZONES.map((item) => ({ value: item, label: item === 'Asia/Manila' ? 'Philippine time (PHT)' : item }))}
              onValue={(next) => setZone(next as (typeof TIMEZONES)[number])}
            />
            <Field label="Address" value={address} onChangeText={setAddress} />
            <Field label="Capacity" keyboardType="number-pad" value={capacity} onChangeText={setCapacity} />
            <Field label="Format (doubles, 6v6, easy)" value={format} onChangeText={setFormat} />
            <Select
              label="Pricing"
              value={pricingType}
              options={PRICING_OPTIONS.map((option) => ({ value: option.value, label: option.label }))}
              onValue={(next) => setPricingType(next as PricingType)}
            />
            {pricingType === 'free' ? null : <Field label="Price in PHP" keyboardType="number-pad" value={price} onChangeText={setPrice} />}
            <Field label="Length in minutes" keyboardType="number-pad" value={minutes} onChangeText={setMinutes} />
          </>
        ) : null}
        {kind === 'activity' ? null : <PhotoField value={media} onChange={setMedia} />}
        <Select
          label={kind === 'invite' ? 'Post it for a group (optional)' : 'Group'}
          value={communityId}
          options={[{ value: 'none', label: 'No group, just me' }, ...mine.map((item) => ({ value: item.id, label: item.name }))]}
          onValue={setCommunityId}
        />
        {error ? (
          <Text accessibilityRole="alert" style={styles.error}>
            {error}
          </Text>
        ) : null}
        <Button
          label={busy ? 'Saving…' : kind === 'event' ? 'Create event' : kind === 'activity' ? 'Log activity' : kind === 'invite' ? 'Post invite' : 'Post'}
          disabled={busy}
          onPress={submit}
        />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 12, paddingBottom: 40 },
  help: { ...text(14, '500', colors.muted), lineHeight: 20, marginTop: -8 },
  rowLabel: { ...text(13, '600', colors.muted), marginBottom: -6 },
  area: { minHeight: 100, textAlignVertical: 'top' },
  error: { ...text(14, '600', colors.danger) },
});
