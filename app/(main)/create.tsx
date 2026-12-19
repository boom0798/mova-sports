import { DEFAULT_POST_FRAMING, POST_SHAPES, type PhotoFraming } from '../../src/domain/framing';
import { CropEditor } from '../../src/ui/cropEditor';
import { assetUri } from '../../src/ui/images';
import { PAID_FEATURES } from '../../src/domain/features';
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import type { ComponentProps } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { hourLabel, nextDays } from '../../src/domain/courts';
import { downpaymentSplit } from '../../src/domain/fees';
import { destinationLabel, formatPhp, meetLabel } from '../../src/domain/invites';
import { PRICING_OPTIONS, type PricingType } from '../../src/domain/pricing';
import { TIMEZONES, parseWallInput } from '../../src/domain/time';
import { type City, type Post, type Sport } from '../../src/domain/types';
import { useApp } from '../../src/state/AppContext';
import { useAuthGate } from '../../src/state/AuthGate';
import { useQuery } from '../../src/state/useQuery';
import { Button, CitySwitch, Field, Screen, Select } from '../../src/ui/components';
import { FeedCard } from '../../src/ui/feed';
import { ChipRow, ChoiceCard, FormSection, PhotoTile, PreviewFrame, SportPicker } from '../../src/ui/form';
import { colors, heading, text } from '../../src/ui/theme';

type Kind = 'post' | 'invite' | 'event' | 'activity';

const KINDS: { value: Kind; label: string; body: string; icon: ComponentProps<typeof Ionicons>['name'] }[] = [
  { value: 'invite', label: 'Invite people', body: 'Ask for company on a run, hike or game.', icon: 'hand-right' },
  { value: 'event', label: 'Host a session', body: 'Set spots and a waitlist for a group session.', icon: 'calendar' },
  { value: 'post', label: 'Share a post', body: 'An update for your city or your group.', icon: 'chatbubble-ellipses' },
  { value: 'activity', label: 'Log an activity', body: 'A run, hike or game you did.', icon: 'stopwatch' },
];

const SPOT_PRESETS: { value: string; label: string }[] = [
  { value: '', label: 'No limit' },
  { value: '4', label: '4' },
  { value: '6', label: '6' },
  { value: '8', label: '8' },
  { value: '12', label: '12' },
  { value: '20', label: '20' },
  { value: 'custom', label: 'Other' },
];

const CAPACITY_PRESETS: { value: string; label: string }[] = [
  { value: '8', label: '8' },
  { value: '12', label: '12' },
  { value: '16', label: '16' },
  { value: '24', label: '24' },
  { value: '40', label: '40' },
  { value: 'custom', label: 'Other' },
];

const TIMES = Array.from({ length: 36 }, (_, index) => {
  const hour = 4 + Math.floor(index / 2);
  const half = index % 2 === 1;
  return {
    value: `${String(hour).padStart(2, '0')}:${half ? '30' : '00'}`,
    label: half ? hourLabel(hour).replace(':00', ':30') : hourLabel(hour),
  };
});

const QUICK_TIMES = ['05:00', '06:00', '07:00', '17:00', '18:00', '19:00'].map((value) => ({
  value,
  label: TIMES.find((item) => item.value === value)?.label ?? value,
}));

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
  const [framing, setFraming] = useState<PhotoFraming | null>(null);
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
  const [spotPreset, setSpotPreset] = useState('');
  const [capacityPreset, setCapacityPreset] = useState('12');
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
                pricePhp: PAID_FEATURES && pricingType !== 'free' && price.trim() ? Number(price) : null,
                pricingType: PAID_FEATURES ? pricingType : 'free',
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
                mediaFraming: media && adjustable ? framing : null,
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
  const adjustable = kind === 'post' || kind === 'invite';
  const preview = kind === 'event' ? null : previewPost();

  function previewPost(): Post {
    const me = user!;
    const when = (() => {
      try {
        return parseWallInput(`${day} ${time}`, 'Asia/Manila').toISOString();
      } catch {
        return null;
      }
    })();
    return {
      id: 'preview',
      authorId: me.id,
      communityId: community,
      city,
      sport,
      body: body.trim() || (kind === 'invite' ? 'Say what you plan to do, the pace or level, and who is welcome.' : 'What happened?'),
      kind: kind === 'activity' ? 'activity' : kind === 'invite' ? 'invite' : 'note',
      distanceKm: kind === 'activity' && distance.trim() ? Number(distance) || null : null,
      durationMinutes: kind === 'activity' && minutes.trim() ? Number(minutes) || null : null,
      mapLat: null,
      mapLng: null,
      inviteAt: kind === 'invite' ? when : null,
      invitePlace: place.trim() || null,
      inviteDestination: kind === 'invite' ? destination.trim() || null : null,
      spotLimit: kind === 'invite' && spotLimit.trim() ? Number(spotLimit) || null : null,
      downpaymentPhp: PAID_FEATURES && kind === 'invite' && downpayment.trim() ? Number(downpayment) || null : null,
      joinCount: 0,
      joined: false,
      communityName: mine.find((item) => item.id === community)?.name ?? null,
      moderationStatus: 'visible',
      createdAt: new Date().toISOString(),
      media: media ? [{ id: 'preview', url: media, framing: adjustable ? framing : null }] : [],
      author: { id: me.id, displayName: me.displayName, username: me.username, avatarColor: me.avatarColor, isDemo: me.isDemo, city: me.city, avatarUrl: me.avatarUrl, coverUrl: me.coverUrl },
      commentCount: 0,
      reactions: { cheer: 0, hype: 0, respect: 0, heart: 0, clap: 0, trophy: 0 },
      myReaction: null,
    };
  }

  function choosePhoto(url: string) {
    setMedia(url);
    setFraming(url ? { ...DEFAULT_POST_FRAMING } : null);
  }

  const dayChips = days.map((item, index) => ({ value: item.value, label: index === 0 ? 'Today' : index === 1 ? 'Tomorrow' : shortDay(item.value) }));
  let step = 0;
  const next = () => (step += 1);

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.kicker}>Create</Text>
        <Text accessibilityRole="header" style={styles.title}>
          What do you want to do?
        </Text>
        <View style={styles.kinds}>
          {KINDS.map((item) => (
            <ChoiceCard key={item.value} icon={item.icon} title={item.label} body={item.body} selected={kind === item.value} onPress={() => setKind(item.value)} compact />
          ))}
          <ChoiceCard icon="people" title="Start a group" body="A club, team or organization with its own members." onPress={() => router.push(`/(main)/community/new?sport=${sport}`)} compact />
        </View>

        <FormSection step={next()} title="Sport and city">
          <SportPicker value={sport} onChange={setSport} />
          <CitySwitch city={city} onChange={setCity} />
        </FormSection>

        <FormSection step={next()} title={kind === 'invite' ? 'The plan' : kind === 'event' ? 'About the session' : kind === 'activity' ? 'Your activity' : 'Your post'} hint={HELP[kind]}>
          {kind === 'event' ? <Field label="Session name" value={title} onChangeText={setTitle} placeholder="Sunday easy 5K" /> : null}
          {kind === 'activity' ? (
            <View style={styles.pair}>
              <View style={styles.flex}>
                <Field label="Distance (km)" keyboardType="decimal-pad" value={distance} onChangeText={setDistance} placeholder="5.2" />
              </View>
              <View style={styles.flex}>
                <Field label="Minutes" keyboardType="number-pad" value={minutes} onChangeText={setMinutes} placeholder="34" />
              </View>
            </View>
          ) : null}
          <Field
            label={kind === 'invite' ? 'What is the plan?' : kind === 'post' ? 'What’s happening?' : 'Details'}
            placeholder={kind === 'invite' ? 'Say what you plan to do, the pace or level, and who is welcome.' : undefined}
            value={body}
            onChangeText={setBody}
            multiline
            style={styles.area}
          />
        </FormSection>

        {timed ? (
          <FormSection step={next()} title="When">
            <ChipRow label="Day" options={dayChips} value={day} onChange={setDay} scroll />
            <ChipRow label="Popular times" options={QUICK_TIMES} value={QUICK_TIMES.some((item) => item.value === time) ? time : null} onChange={setTime} scroll />
            <Select label="Or pick a time" value={time} options={TIMES} onValue={setTime} />
            {kind === 'event' ? (
              <Select
                label="Timezone"
                value={zone}
                options={TIMEZONES.map((item) => ({ value: item, label: item === 'Asia/Manila' ? 'Philippine time (PHT)' : item }))}
                onValue={(value) => setZone(value as (typeof TIMEZONES)[number])}
              />
            ) : null}
          </FormSection>
        ) : null}

        <FormSection step={next()} title="Where" hint={kind === 'invite' ? 'Shown large on the post so nobody has to ask.' : kind === 'event' ? undefined : 'Optional.'}>
          {timed ? (
            <Field label={kind === 'invite' ? meetLabel(sport) : 'Place'} value={place} onChangeText={setPlace} placeholder={MEET_HINT[sport]} />
          ) : (
            <Field label="Location (optional)" value={place} onChangeText={setPlace} placeholder={kind === 'activity' ? 'Where you trained, like the coast road' : 'Where this happened'} />
          )}
          {kind === 'invite' && destinationLabel(sport) ? (
            <Field label={`${destinationLabel(sport)} (optional)`} value={destination} onChangeText={setDestination} placeholder={sport === 'hiking' ? 'Which trail or peak' : 'The loop or distance you will run'} />
          ) : null}
          {kind === 'event' ? <Field label="Address" value={address} onChangeText={setAddress} /> : null}
        </FormSection>

        {kind === 'invite' ? (
          <FormSection step={next()} title="Spots" hint="People see how many spots are taken, like 15/20.">
            <ChipRow options={SPOT_PRESETS} value={spotPreset} onChange={(value) => {
                setSpotPreset(value);
                setSpotLimit(value === 'custom' ? '' : value);
              }} />
            {spotPreset === 'custom' ? <Field label="How many spots" keyboardType="number-pad" value={spotLimit} onChangeText={setSpotLimit} placeholder="15" /> : null}
            {PAID_FEATURES ? (
              <>
                <Field label="Downpayment to secure a spot (optional, ₱)" keyboardType="number-pad" value={downpayment} onChangeText={setDownpayment} placeholder="200" />
                <Text style={styles.help}>{downpaymentHelp(downpayment)}</Text>
              </>
            ) : null}
          </FormSection>
        ) : null}

        {kind === 'event' ? (
          <FormSection step={next()} title="Spots and format">
            <ChipRow label="Capacity" options={CAPACITY_PRESETS} value={capacityPreset} onChange={(value) => {
                setCapacityPreset(value);
                setCapacity(value === 'custom' ? '' : value);
              }} />
            {capacityPreset === 'custom' ? <Field label="Capacity" keyboardType="number-pad" value={capacity} onChangeText={setCapacity} placeholder="30" /> : null}
            <Field label="Format (doubles, 6v6, easy)" value={format} onChangeText={setFormat} />
            <Field label="Length in minutes" keyboardType="number-pad" value={minutes} onChangeText={setMinutes} placeholder="90" />
            {PAID_FEATURES ? (
              <>
                <Select
                  label="Pricing"
                  value={pricingType}
                  options={PRICING_OPTIONS.map((option) => ({ value: option.value, label: option.label }))}
                  onValue={(value) => setPricingType(value as PricingType)}
                />
                {pricingType === 'free' ? null : <Field label="Price in PHP" keyboardType="number-pad" value={price} onChangeText={setPrice} />}
              </>
            ) : null}
          </FormSection>
        ) : null}

        {kind === 'activity' ? null : (
          <FormSection step={next()} title={kind === 'event' ? 'Cover photo' : 'Photo'}>
            {media && adjustable ? (
              <>
                <CropEditor
                  source={assetUri(media)}
                  aspect={(framing ?? DEFAULT_POST_FRAMING).aspect}
                  zoom={(framing ?? DEFAULT_POST_FRAMING).zoom}
                  offset={{ x: (framing ?? DEFAULT_POST_FRAMING).offsetX, y: (framing ?? DEFAULT_POST_FRAMING).offsetY }}
                  onOffset={(next) => setFraming({ ...(framing ?? DEFAULT_POST_FRAMING), offsetX: next.x, offsetY: next.y })}
                  onZoom={(next) => setFraming({ ...(framing ?? DEFAULT_POST_FRAMING), zoom: next })}
                />
                <ChipRow
                  label="Shape"
                  options={POST_SHAPES.map((item) => ({ value: item.value, label: item.label }))}
                  value={String((framing ?? DEFAULT_POST_FRAMING).aspect)}
                  onChange={(value) => setFraming({ ...(framing ?? DEFAULT_POST_FRAMING), aspect: Number(value), offsetX: 0, offsetY: 0 })}
                  scroll
                />
                <Button label="Remove photo" tone="ghost" onPress={() => choosePhoto('')} />
              </>
            ) : (
              <PhotoTile value={media} onChange={choosePhoto} hint={adjustable ? 'After you pick it, drag and zoom to frame it.' : undefined} />
            )}
          </FormSection>
        )}

        <FormSection step={next()} title="Post it for a group" hint={mine.length === 0 ? 'Join or start a group to post for it.' : 'Optional. Members see it first.'}>
          <ChipRow
            options={[{ value: 'none', label: 'Just me', icon: 'person-outline' }, ...mine.map((item) => ({ value: item.id, label: item.name, icon: 'people-outline' as const }))]}
            value={communityId}
            onChange={setCommunityId}
            scroll
          />
        </FormSection>

        {preview ? (
          <PreviewFrame>
            <FeedCard post={preview} viewerId={null} />
          </PreviewFrame>
        ) : null}

        {error ? (
          <Text accessibilityRole="alert" style={styles.error}>
            {error}
          </Text>
        ) : null}
        <Button
          label={busy ? 'Saving…' : kind === 'event' ? 'Create session' : kind === 'activity' ? 'Log activity' : kind === 'invite' ? 'Post invite' : 'Post'}
          disabled={busy}
          onPress={submit}
        />
      </ScrollView>
    </Screen>
  );
}

function shortDay(value: string): string {
  const [year, month, date] = value.split('-').map(Number) as [number, number, number];
  const at = new Date(Date.UTC(year, month - 1, date, 12));
  return new Intl.DateTimeFormat('en-PH', { weekday: 'short', day: 'numeric', timeZone: 'UTC' }).format(at);
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 14, paddingBottom: 48 },
  kicker: { ...text(13, '800', colors.orangeText), letterSpacing: 1.2, textTransform: 'uppercase' },
  title: { ...heading(30) },
  kinds: { gap: 8 },
  pair: { flexDirection: 'row', gap: 10 },
  flex: { flex: 1 },
  help: { ...text(13, '500', colors.muted), lineHeight: 18 },
  area: { minHeight: 100, textAlignVertical: 'top' },
  error: { ...text(14, '600', colors.danger) },
});
