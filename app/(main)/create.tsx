import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text } from 'react-native';
import { nextDays } from '../../src/domain/courts';
import { PRICING_OPTIONS, type PricingType } from '../../src/domain/pricing';
import { REPEAT_CHOICES, SESSION_TIMES, tbdPlaceholder, upcomingWeeks } from '../../src/domain/series';
import { SPORT_LABEL } from '../../src/domain/sports';
import { TIMEZONES, parseWallInput } from '../../src/domain/time';
import { SPORTS, type City, type Sport } from '../../src/domain/types';
import { useApp } from '../../src/state/AppContext';
import { useAuthGate } from '../../src/state/AuthGate';
import { useQuery } from '../../src/state/useQuery';
import { Button, ChoiceChips, CitySwitch, Field, Screen, Select, Toggle } from '../../src/ui/components';
import { PhotoField } from '../../src/ui/photo';
import { colors, text } from '../../src/ui/theme';

type Kind = 'post' | 'invite' | 'event' | 'activity';

const KINDS: { value: Kind; label: string }[] = [
  { value: 'invite', label: 'Invite people to join me' },
  { value: 'event', label: 'Host an event' },
  { value: 'post', label: 'Share a post' },
  { value: 'activity', label: 'Log an activity' },
];

const HELP: Record<Kind, string> = {
  invite: 'Ask for company. Say what you are doing, when, and where to meet. People nearby can join with one tap, and you are told who is coming.',
  event: 'A session with a set capacity. People reserve a spot, and a waitlist opens when it is full.',
  post: 'An update for your city or your group.',
  activity: 'A run, hike, or game you did. Type the km yourself, or import a GPX from your watch on Profile. This is self-logged, not a verified race result.',
};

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
  const weeksAhead = useMemo(() => upcomingWeeks(new Date(), 8), []);
  const [repeat, setRepeat] = useState(false);
  const [repeatWeeks, setRepeatWeeks] = useState<number>(8);
  const [tbd, setTbd] = useState(false);
  const [targetWeek, setTargetWeek] = useState(weeksAhead[1]?.value ?? weeksAhead[0]?.value ?? '');
  const [zone, setZone] = useState<(typeof TIMEZONES)[number]>('Asia/Manila');
  const [place, setPlace] = useState('');
  const [address, setAddress] = useState('');
  const [capacity, setCapacity] = useState('12');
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
      const undecided = kind === 'event' && tbd;
      const when = undecided ? tbdPlaceholder(targetWeek, zone) : parseWallInput(`${day} ${time}`, kind === 'event' ? zone : 'Asia/Manila').toISOString();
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
                repeatWeeks: repeat && !tbd ? repeatWeeks : null,
                dateTbd: tbd,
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
                invitePlace: kind === 'invite' ? place : null,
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
        {kind === 'event' ? (
          <>
            <Toggle
              label="Date to be decided"
              help="Not sure of the day yet? People can join to show interest, and you set the date later."
              value={tbd}
              onValue={(next) => {
                setTbd(next);
                if (next) setRepeat(false);
              }}
            />
            <Toggle
              label="Repeats every week"
              help="Set it up once. Each week gets its own spots, waitlist and check-in."
              value={repeat}
              onValue={(next) => {
                setRepeat(next);
                if (next) setTbd(false);
              }}
            />
            {repeat ? (
              <ChoiceChips
                label="How many weeks"
                value={repeatWeeks}
                options={REPEAT_CHOICES.map((weeks) => ({ value: weeks, label: `${weeks} weeks` }))}
                onValue={setRepeatWeeks}
              />
            ) : null}
          </>
        ) : null}
        {timed ? (
          <>
            {kind === 'event' && tbd ? (
              <Select label="Week you are aiming for" value={targetWeek} options={weeksAhead} onValue={setTargetWeek} />
            ) : (
              <>
                <Select label={kind === 'event' && repeat ? 'First day' : 'Day'} value={day} options={days} onValue={setDay} />
                <Select label="Time" value={time} options={SESSION_TIMES} onValue={setTime} />
              </>
            )}
            <Field label={kind === 'invite' ? 'Where to meet' : 'Place'} value={place} onChangeText={setPlace} placeholder="Tagum City Plaza, flagpole side" />
          </>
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
          label={busy ? 'Saving…' : kind === 'event' ? (repeat && !tbd ? `Create ${repeatWeeks} weekly sessions` : 'Create event') : kind === 'activity' ? 'Log activity' : kind === 'invite' ? 'Post invite' : 'Post'}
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
