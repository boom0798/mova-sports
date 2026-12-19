import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { GROUP_LEVELS, groupNameIdeas, homeBaseLabel } from '../../../src/domain/groups';
import { CITY_LABEL, SPORT_LABEL } from '../../../src/domain/sports';
import { SPORTS, type City, type GroupKind, type JoinPolicy, type SkillLevel, type Sport } from '../../../src/domain/types';
import { useApp } from '../../../src/state/AppContext';
import { Button, CitySwitch, Field, Screen } from '../../../src/ui/components';
import { ChipRow, ChoiceCard, FormSection, PhotoTile, PreviewFrame, SportPicker } from '../../../src/ui/form';
import { GROUP_KINDS, GroupDetails, GroupKindBadge, kindMeta } from '../../../src/ui/groups';
import { RemoteImage } from '../../../src/ui/meetups';
import { colors, heading, text } from '../../../src/ui/theme';

const SCHEDULE_IDEAS: Record<Sport, string[]> = {
  hiking: ['Saturdays, 5:00 AM', 'Sundays, 4:30 AM'],
  running: ['Wednesdays, 7:00 PM', 'Weekdays, 5:30 AM'],
  pickleball: ['Weekdays, 6:00 AM', 'Tuesdays and Thursdays, 6:00 PM'],
  basketball: ['Tuesdays and Thursdays, 7:00 PM', 'Fridays, 6:00 PM'],
  zumba: ['Mondays and Wednesdays, 6:00 PM'],
  step_dance: ['Saturdays, 4:00 PM'],
};

export default function NewGroup() {
  const params = useLocalSearchParams<{ kind?: string; sport?: string }>();
  const { api, city: selectedCity, user } = useApp();
  const startKind = (['club', 'team', 'organization'] as GroupKind[]).find((item) => item === params.kind) ?? 'club';
  const [kind, setKind] = useState<GroupKind>(startKind);
  const [joinPolicy, setJoinPolicy] = useState<JoinPolicy>(startKind === 'club' ? 'open' : 'request');
  const [sport, setSport] = useState<Sport>((SPORTS as readonly string[]).includes(params.sport ?? '') ? (params.sport as Sport) : user?.sports[0] ?? 'running');
  const [city, setCity] = useState<City>(selectedCity);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [homeBase, setHomeBase] = useState('');
  const [schedule, setSchedule] = useState('');
  const [level, setLevel] = useState<SkillLevel>('all');
  const [banner, setBanner] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const meta = kindMeta(kind);
  const ideas = groupNameIdeas(sport, CITY_LABEL[city]);

  function chooseKind(next: GroupKind) {
    setKind(next);
    setJoinPolicy(next === 'club' ? 'open' : 'request');
  }

  function create() {
    setBusy(true);
    setError(null);
    void api
      .createCommunity({ name, description, city, sport, homeBase, schedule, level, kind, joinPolicy, bannerUrl: banner || null })
      .then((community) => router.replace(`/(main)/community/${community.id}`))
      .catch((reason: unknown) => setError(reason instanceof Error ? reason.message : 'Could not create the group.'))
      .finally(() => setBusy(false));
  }

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.kicker}>Start a group</Text>
        <Text accessibilityRole="header" style={styles.title}>
          Bring your people together
        </Text>
        <Text style={styles.lead}>You will be the owner. You can name moderators, run sessions for the group and review reports.</Text>

        <FormSection step={1} title="What kind of group?">
          {GROUP_KINDS.map((item) => (
            <ChoiceCard key={item.value} icon={item.icon} title={item.label} body={item.body} selected={kind === item.value} onPress={() => chooseKind(item.value)} compact />
          ))}
        </FormSection>

        <FormSection step={2} title={`Name your ${meta.label.toLowerCase()}`} hint="Pick the sport and city so people nearby can find it.">
          <SportPicker value={sport} onChange={setSport} />
          <CitySwitch city={city} onChange={setCity} />
          <Field label="Name" value={name} onChangeText={setName} placeholder={ideas[0]} />
          <ChipRow label="Ideas" options={ideas.map((idea) => ({ value: idea, label: idea }))} value={name} onChange={setName} scroll />
          <Field
            label={kind === 'organization' ? 'Who you are and who can join' : 'What you do together'}
            value={description}
            onChangeText={setDescription}
            multiline
            style={styles.area}
            placeholder={kind === 'team' ? 'Where you play, how often you train, and what you look for in a teammate.' : 'The pace or level, how often you meet, and who is welcome.'}
          />
        </FormSection>

        <FormSection step={3} title="Where and when you meet" hint="Shown large on the group page, like the key places on a post.">
          <Field label={homeBaseLabel(sport)} value={homeBase} onChangeText={setHomeBase} placeholder={sport === 'hiking' ? 'Where the ride leaves' : sport === 'running' ? 'Where runs start' : 'Which court or venue'} />
          <Field label="Usually meets" value={schedule} onChangeText={setSchedule} placeholder={SCHEDULE_IDEAS[sport][0]} />
          <ChipRow options={SCHEDULE_IDEAS[sport].map((idea) => ({ value: idea, label: idea }))} value={schedule} onChange={setSchedule} scroll />
          <ChipRow label="Level" options={GROUP_LEVELS} value={level} onChange={setLevel} />
        </FormSection>

        <FormSection step={4} title="Who can join">
          <ChoiceCard icon="enter-outline" title="Anyone can join" body="People join with one tap. Good for clubs." selected={joinPolicy === 'open'} onPress={() => setJoinPolicy('open')} compact />
          <ChoiceCard icon="lock-closed-outline" title="Ask to join" body="You or a moderator let each person in. Good for teams and organizations." selected={joinPolicy === 'request'} onPress={() => setJoinPolicy('request')} compact />
        </FormSection>

        <FormSection step={5} title="Add a banner">
          <PhotoTile value={banner} onChange={setBanner} label="Add a banner photo" hint="Your team photo, logo or favorite trail." />
        </FormSection>

        <PreviewFrame>
          <View style={styles.preview}>
            {banner ? <RemoteImage url={banner} style={styles.previewBanner} label="Banner preview" /> : <View style={[styles.previewBanner, styles.previewFallback]} />}
            <View style={styles.previewBody}>
              <GroupKindBadge kind={kind} />
              <Text style={styles.previewName}>{name.trim() || ideas[0]}</Text>
              <Text style={styles.previewMeta}>
                {CITY_LABEL[city]} · {SPORT_LABEL[sport]} · 1 member
              </Text>
              <GroupDetails group={{ sport, homeBase: homeBase.trim() || null, schedule: schedule.trim() || null, level, joinPolicy }} />
            </View>
          </View>
        </PreviewFrame>

        {error ? (
          <Text accessibilityRole="alert" style={styles.error}>
            {error}
          </Text>
        ) : null}
        <Button label={busy ? 'Creating…' : `Create ${meta.label.toLowerCase()}`} disabled={busy} onPress={create} />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 14, paddingBottom: 48 },
  kicker: { ...text(13, '800', colors.orangeText), letterSpacing: 1.2, textTransform: 'uppercase' },
  title: { ...heading(30) },
  lead: { ...text(14, '500', colors.muted), lineHeight: 20 },
  area: { minHeight: 96, textAlignVertical: 'top' },
  error: { ...text(14, '600', colors.danger) },
  preview: { backgroundColor: colors.bgRaised, borderRadius: 22, borderWidth: 1, borderColor: colors.line, overflow: 'hidden' },
  previewBanner: { width: '100%', height: 110 },
  previewFallback: { backgroundColor: colors.orange },
  previewBody: { padding: 14, gap: 8 },
  previewName: { ...heading(24) },
  previewMeta: { ...text(13, '500', colors.muted) },
});
