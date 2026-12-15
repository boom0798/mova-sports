import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { areasFor, findArea } from '../../src/domain/areas';
import { REPORT_REASONS } from '../../src/domain/chat';
import { areaLockedMessage, DISTANCE_CHOICES, PARTNER_NOTE_MAX, partnerSettingsProblem } from '../../src/domain/partners';
import { CITY_LABEL, SPORT_LABEL } from '../../src/domain/sports';
import { CITIES, SPORTS, type PartnerCard, type PartnerFilter, type PartnerSettings, type PartnerSettingsInput, type Sport } from '../../src/domain/types';
import { useApp } from '../../src/state/AppContext';
import { useQuery } from '../../src/state/useQuery';
import { Avatar, Button, EmptyState, Icon, QueryStatus, Screen } from '../../src/ui/components';
import { ChatSheet, type SheetOption } from '../../src/ui/chat';
import { FadeIn, PressScale, tapFeedback } from '../../src/ui/motion';
import { Chip, PartnerCardView, PartnerRadar, Toggle, whereLine } from '../../src/ui/partners';
import { colors, heading, kicker, lift, radius, text } from '../../src/ui/theme';

const REASON_LABEL: Record<(typeof REPORT_REASONS)[number], string> = {
  spam: 'Spam',
  harassment: 'Harassment',
  safety: 'Safety concern',
  other: 'Something else',
};

type Sheet = { kind: 'menu'; card: PartnerCard } | { kind: 'report'; card: PartnerCard } | { kind: 'block'; card: PartnerCard } | null;

export default function FindPartners() {
  const { api, user, epoch } = useApp();
  const [view, setView] = useState<'list' | 'radar'>('list');
  const [filter, setFilter] = useState<PartnerFilter>({ sport: 'all', fitsMyLevel: false, maxKm: 25 });
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<PartnerSettingsInput | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [sheet, setSheet] = useState<Sheet>(null);

  const settings = useQuery(() => (user ? api.getPartnerSettings() : Promise.resolve(null)), [epoch, user?.id]);
  const looking = Boolean(settings.data?.looking);
  const partners = useQuery(
    () => (user && looking ? api.listPartners(filter) : Promise.resolve([])),
    [epoch, user?.id, looking, filter.sport, filter.fitsMyLevel, filter.maxKm],
  );
  const invites = useQuery(() => (user ? api.listPartnerInvites() : Promise.resolve([])), [epoch, user?.id]);

  // Start the form from what is saved, and again whenever it changes underneath.
  useEffect(() => {
    if (settings.data && !editing) {
      const { updatedAt: _ignored, areaLockedUntil: _locked, ...rest } = settings.data;
      setDraft(rest);
    }
  }, [settings.data, editing]);

  const cards = partners.data ?? [];
  const selectedCard = useMemo(() => cards.find((card) => card.id === selected) ?? null, [cards, selected]);
  const mySkillCount = Object.keys(user?.skills ?? {}).length;

  if (!user) {
    return (
      <Screen>
        <View style={styles.content}>
          <EmptyState icon="people-outline" title="Sign in to find partners" body="See players nearby who want a game, and invite them to play." />
        </View>
      </Screen>
    );
  }
  const me = user;

  function reloadAll() {
    settings.reload();
    partners.reload();
    invites.reload();
  }

  async function run(key: string, work: () => Promise<unknown>, done?: string) {
    setBusy(key);
    setNotice(null);
    try {
      await work();
      if (done) {
        tapFeedback('success');
        setNotice(done);
      }
      partners.reload();
      invites.reload();
    } catch (reason) {
      setNotice(reason instanceof Error ? reason.message : 'That did not go through. Try again.');
    } finally {
      setBusy(null);
    }
  }

  async function save(next: PartnerSettingsInput, done: string) {
    const problem = partnerSettingsProblem(next);
    if (problem) {
      setFormError(problem);
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      await api.savePartnerSettings(next);
      tapFeedback('success');
      setEditing(false);
      setNotice(done);
      reloadAll();
    } catch (reason) {
      setFormError(reason instanceof Error ? reason.message : 'Could not save. Try again.');
    } finally {
      setSaving(false);
    }
  }

  async function openChat(userId: string) {
    setBusy(userId);
    try {
      const id = await api.getDirectChatWith(userId);
      if (id) router.push(`/(main)/chat/${id}`);
      else setNotice('That chat is closed.');
    } catch (reason) {
      setNotice(reason instanceof Error ? reason.message : 'That chat did not open. Try again.');
    } finally {
      setBusy(null);
    }
  }

  async function accept(userId: string) {
    setBusy(userId);
    setNotice(null);
    try {
      const id = await api.respondPartnerInvite(userId, true);
      tapFeedback('success');
      reloadAll();
      if (id) router.push(`/(main)/chat/${id}`);
    } catch (reason) {
      setNotice(reason instanceof Error ? reason.message : 'That did not go through. Try again.');
    } finally {
      setBusy(null);
    }
  }

  function actionsFor(card: PartnerCard) {
    const first = card.displayName.split(' ')[0];
    return {
      onInvite: () => void run(card.id, () => api.invitePartner(card.id), `Invite sent. ${first} can accept or decline.`),
      onCancel: () => void run(card.id, () => api.cancelPartnerInvite(card.id), 'Invite taken back.'),
      onAccept: () => void accept(card.id),
      onDecline: () => void run(card.id, () => api.respondPartnerInvite(card.id, false), 'Declined. They will not be told why.'),
      onMessage: () => void openChat(card.id),
      onMore: () => setSheet({ kind: 'menu', card }),
      onProfile: () => router.push(`/(main)/user/${card.id}`),
    };
  }

  async function reportProfile(card: PartnerCard, reason: string) {
    setSheet(null);
    try {
      await api.report({ targetType: 'profile', targetId: card.id, reason, details: 'Reported from Find partners.' });
      setNotice('Thanks. A moderator will take a look.');
    } catch (reason) {
      setNotice(reason instanceof Error ? reason.message : 'The report did not send. Try again.');
    }
  }

  async function blockPlayer(card: PartnerCard) {
    setSheet(null);
    setSelected(null);
    await run(card.id, () => api.block(card.id), `Blocked. You and ${card.displayName.split(' ')[0]} will not see each other here.`);
  }

  const showForm = Boolean(draft) && (!looking || editing);
  const area = findArea(settings.data?.area);

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <FadeIn>
          <Text style={kicker(colors.brand)}>Partners nearby</Text>
          <Text style={styles.title}>Find someone to play with</Text>
          <Text style={styles.lead}>Players near you who want a game. Invite one, and when you both say yes, a chat opens.</Text>
        </FadeIn>

        <QueryStatus queries={[settings]} label="Loading your partner settings" />

        {notice ? (
          <PressScale accessibilityRole="button" accessibilityLabel={`${notice} Dismiss`} haptic="none" onPress={() => setNotice(null)} style={styles.notice}>
            <Icon name="checkmark-circle" size={16} color={colors.limeInk} />
            <Text style={styles.noticeText}>{notice}</Text>
          </PressScale>
        ) : null}

        {settings.data && looking && !editing ? (
          <FadeIn style={styles.status}>
            <View style={styles.statusRow}>
              <View style={styles.statusIcon}>
                <Icon name="radio-outline" size={20} color={colors.limeInk} />
              </View>
              <View style={styles.flex}>
                <Text style={styles.statusTitle}>You are visible to players nearby</Text>
                <Text style={styles.statusBody}>
                  {area ? `Area: ${area.label} (only you see this)` : 'Pick an area'} · {settings.data.sports.map((sport) => SPORT_LABEL[sport]).join(', ')}
                </Text>
              </View>
              <Toggle
                label="Looking for partners"
                value
                disabled={saving}
                onChange={() => draft && void save({ ...draft, looking: false }, 'You are hidden. Nobody sees you here until you turn it back on.')}
              />
            </View>
            <PressScale accessibilityRole="button" accessibilityLabel="Edit partner settings" haptic="select" onPress={() => setEditing(true)} style={styles.editLink}>
              <Icon name="create-outline" size={15} color={colors.brand} />
              <Text style={styles.editText}>Edit area, sports or note</Text>
            </PressScale>
          </FadeIn>
        ) : null}

        {showForm && draft ? (
          <SetupCard
            draft={draft}
            setDraft={(next) => {
              setDraft(next);
              setFormError(null);
            }}
            privateProfile={me.visibility === 'private'}
            saved={settings.data}
            error={formError}
            saving={saving}
            editing={looking}
            onCancel={() => {
              setEditing(false);
              setFormError(null);
            }}
            onSave={() => void save({ ...draft, looking: true }, looking ? 'Saved.' : 'You are looking for partners. Players nearby can see you now.')}
          />
        ) : null}

        {(invites.data ?? []).length > 0 ? (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Invites</Text>
            {(invites.data ?? []).map((invite, index) => {
              const first = invite.person.displayName.split(' ')[0];
              return (
                <FadeIn key={invite.person.id} delay={index * 40} style={styles.invite}>
                  <PressScale accessibilityRole="link" accessibilityLabel={`${invite.person.displayName}, open profile`} haptic="none" onPress={() => router.push(`/(main)/user/${invite.person.id}`)}>
                    <Avatar name={invite.person.displayName} color={invite.person.avatarColor} imageUrl={invite.person.avatarUrl} size={46} />
                  </PressScale>
                  <View style={styles.flex}>
                    <Text style={styles.inviteName}>{invite.person.displayName} wants to play</Text>
                    <Text style={styles.inviteMeta}>
                      {whereLine(invite.person, invite.distanceLabel)} · {invite.person.sports.map((sport) => SPORT_LABEL[sport]).join(', ')}
                    </Text>
                    <View style={styles.inviteActions}>
                      <PressScale
                        accessibilityRole="button"
                        accessibilityLabel={`Accept ${first}'s invite`}
                        disabled={busy === invite.person.id}
                        onPress={() => void accept(invite.person.id)}
                        style={[styles.smallButton, styles.smallLime]}
                      >
                        <Icon name="checkmark" size={15} color={colors.primaryInk} />
                        <Text style={styles.smallLimeText}>Accept</Text>
                      </PressScale>
                      <PressScale
                        accessibilityRole="button"
                        accessibilityLabel={`Decline ${first}'s invite`}
                        disabled={busy === invite.person.id}
                        onPress={() => void run(invite.person.id, () => api.respondPartnerInvite(invite.person.id, false), 'Declined. They will not be told why.')}
                        style={[styles.smallButton, styles.smallGhost]}
                      >
                        <Text style={styles.smallGhostText}>Decline</Text>
                      </PressScale>
                    </View>
                  </View>
                </FadeIn>
              );
            })}
          </View>
        ) : null}

        {looking && !editing ? (
          <View style={styles.section}>
            <View style={styles.segment} accessibilityRole="tablist">
              {(['list', 'radar'] as const).map((item) => {
                const on = view === item;
                return (
                  <PressScale
                    key={item}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: on }}
                    accessibilityLabel={item === 'list' ? 'List' : 'Radar'}
                    haptic="select"
                    onPress={() => setView(item)}
                    style={[styles.segmentItem, on && styles.segmentOn]}
                  >
                    <Icon name={item === 'list' ? 'list-outline' : 'radio-outline'} size={16} color={on ? colors.primaryInk : colors.muted} />
                    <Text style={[styles.segmentText, on && styles.segmentTextOn]}>{item === 'list' ? 'List' : 'Radar'}</Text>
                  </PressScale>
                );
              })}
            </View>

            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
              <Chip label="All sports" selected={filter.sport === 'all'} onPress={() => setFilter({ ...filter, sport: 'all' })} />
              {SPORTS.map((sport) => (
                <Chip key={sport} label={SPORT_LABEL[sport]} selected={filter.sport === sport} onPress={() => setFilter({ ...filter, sport })} />
              ))}
            </ScrollView>
            <View style={styles.filterWrap}>
              <Chip label="Fits my level" icon="checkmark-circle-outline" selected={filter.fitsMyLevel} onPress={() => setFilter({ ...filter, fitsMyLevel: !filter.fitsMyLevel })} />
              <View style={styles.divider} />
              {DISTANCE_CHOICES.map((km) => (
                <Chip key={km} label={`${km} km`} selected={filter.maxKm === km} onPress={() => setFilter({ ...filter, maxKm: km })} />
              ))}
            </View>
            {filter.fitsMyLevel && mySkillCount === 0 ? (
              <Text style={styles.hint} accessibilityRole="link" onPress={() => router.push('/(main)/settings')}>
                Set your own level in Settings so we can match you fairly.
              </Text>
            ) : null}

            <QueryStatus queries={[partners]} label="Looking for players nearby" />
            {partners.data && cards.length === 0 ? (
              <EmptyState
                icon="people-outline"
                title="Nobody nearby yet"
                body={filter.fitsMyLevel || filter.sport !== 'all' || filter.maxKm < 25 ? 'Try fewer filters or a wider distance.' : 'Check back soon. New players turn this on every day.'}
              />
            ) : null}

            {view === 'radar' && cards.length > 0 ? (
              <>
                <PartnerRadar
                  cards={cards}
                  maxKm={filter.maxKm}
                  me={{ id: me.id, displayName: me.displayName, avatarColor: me.avatarColor, avatarUrl: me.avatarUrl }}
                  selectedId={selected}
                  onSelect={(id) => setSelected((current) => (current === id ? null : id))}
                />
                {selectedCard ? (
                  <FadeIn key={selectedCard.id}>
                    <PartnerCardView card={selectedCard} busy={busy === selectedCard.id} actions={actionsFor(selectedCard)} />
                  </FadeIn>
                ) : (
                  <Text style={styles.hintCenter}>Tap a player on the radar to see who they are.</Text>
                )}
              </>
            ) : null}

            {view === 'list'
              ? cards.map((card, index) => (
                  <FadeIn key={card.id} delay={Math.min(index, 8) * 40}>
                    <PartnerCardView card={card} busy={busy === card.id} actions={actionsFor(card)} />
                  </FadeIn>
                ))
              : null}
          </View>
        ) : null}
      </ScrollView>
      {sheet ? <PartnerSheet sheet={sheet} goTo={setSheet} onReport={reportProfile} onBlock={blockPlayer} /> : null}
    </Screen>
  );
}

function SetupCard({
  draft,
  setDraft,
  privateProfile,
  saved,
  error,
  saving,
  editing,
  onCancel,
  onSave,
}: {
  draft: PartnerSettingsInput;
  setDraft: (next: PartnerSettingsInput) => void;
  privateProfile: boolean;
  saved: PartnerSettings | null | undefined;
  error: string | null;
  saving: boolean;
  editing: boolean;
  onCancel: () => void;
  onSave: () => void;
}) {
  // Picking a new area is limited to twice a week, so nobody can move around to work out where others are.
  const lockedUntil = saved?.areaLockedUntil && saved.area ? new Date(saved.areaLockedUntil) : null;
  const toggleSport = (sport: Sport) =>
    setDraft({ ...draft, sports: draft.sports.includes(sport) ? draft.sports.filter((item) => item !== sport) : [...draft.sports, sport] });
  return (
    <FadeIn style={styles.setup}>
      <View style={styles.setupHead}>
        <View style={styles.flex}>
          <Text style={styles.setupTitle}>{editing ? 'Your partner settings' : 'Looking for partners?'}</Text>
          <Text style={styles.setupBody}>Turn it on to see players nearby and let them find you.</Text>
        </View>
      </View>

      <Text style={styles.label}>City</Text>
      <View style={styles.wrap}>
        {CITIES.map((city) => (
          <Chip
            key={city}
            label={CITY_LABEL[city]}
            selected={draft.city === city}
            disabled={Boolean(lockedUntil) && city !== saved?.city}
            onPress={() => setDraft({ ...draft, city, area: draft.city === city ? draft.area : null })}
          />
        ))}
      </View>

      <Text style={styles.label}>Your area</Text>
      <View style={styles.wrap}>
        {areasFor(draft.city).map((area) => (
          <Chip
            key={area.code}
            label={area.label}
            selected={draft.area === area.code}
            disabled={Boolean(lockedUntil) && area.code !== saved?.area}
            onPress={() => setDraft({ ...draft, area: area.code })}
          />
        ))}
      </View>
      {lockedUntil ? <Text style={styles.areaLock}>{areaLockedMessage(lockedUntil)}</Text> : null}

      <Text style={styles.label}>Sports</Text>
      <View style={styles.wrap}>
        {SPORTS.map((sport) => (
          <Chip key={sport} label={SPORT_LABEL[sport]} selected={draft.sports.includes(sport)} onPress={() => toggleSport(sport)} />
        ))}
      </View>

      <Text style={styles.label}>A short note (optional)</Text>
      <TextInput
        value={draft.note}
        onChangeText={(note) => setDraft({ ...draft, note })}
        placeholder="Like: Early doubles, any level that loves to rally."
        placeholderTextColor={colors.muted}
        accessibilityLabel="A short note"
        maxLength={PARTNER_NOTE_MAX + 20}
        multiline
        style={styles.input}
      />
      <Text style={[styles.counter, draft.note.trim().length > PARTNER_NOTE_MAX && { color: colors.danger }]}>
        {draft.note.trim().length}/{PARTNER_NOTE_MAX}
      </Text>

      <View style={styles.privacy}>
        <Icon name="shield-checkmark-outline" size={18} color={colors.brand} />
        <Text style={styles.privacyText}>
          Others only see a rounded distance, like “About 3 km”, and your city. Never your area or where you are. You can turn this off any time.
        </Text>
      </View>
      {privateProfile ? (
        <Text style={styles.warn}>Your profile is private, so nobody can find you here. Make it public or members only in Settings to use this.</Text>
      ) : null}
      {error ? (
        <Text accessibilityRole="alert" style={styles.error}>
          {error}
        </Text>
      ) : null}
      <Button label={editing ? 'Save' : 'Start looking'} icon={editing ? 'checkmark' : 'radio-outline'} disabled={saving} onPress={onSave} />
      {editing ? <Button label="Cancel" tone="ghost" disabled={saving} onPress={onCancel} /> : null}
    </FadeIn>
  );
}

function PartnerSheet({
  sheet,
  goTo,
  onReport,
  onBlock,
}: {
  sheet: NonNullable<Sheet>;
  goTo: (sheet: Sheet) => void;
  onReport: (card: PartnerCard, reason: string) => void;
  onBlock: (card: PartnerCard) => void;
}) {
  const first = sheet.card.displayName.split(' ')[0] ?? 'them';
  let title = sheet.card.displayName;
  let body: string | undefined;
  let options: SheetOption[];
  if (sheet.kind === 'report') {
    title = `Report ${first}?`;
    body = 'A moderator reviews every report. They will not know it was you.';
    options = REPORT_REASONS.map((reason) => ({ key: reason, label: REASON_LABEL[reason], icon: 'flag-outline', onPress: () => onReport(sheet.card, reason) }));
  } else if (sheet.kind === 'block') {
    title = `Block ${first}?`;
    body = 'You will not see each other here or in chats, and any open invite between you is cancelled. You can unblock later in Settings.';
    options = [{ key: 'block', label: `Block ${first}`, icon: 'ban-outline', danger: true, onPress: () => onBlock(sheet.card) }];
  } else {
    options = [
      {
        key: 'profile',
        label: 'View profile',
        icon: 'person-outline',
        onPress: () => {
          goTo(null);
          router.push(`/(main)/user/${sheet.card.id}`);
        },
      },
      { key: 'report', label: 'Report', icon: 'flag-outline', onPress: () => goTo({ kind: 'report', card: sheet.card }) },
      { key: 'block', label: `Block ${first}`, icon: 'ban-outline', danger: true, onPress: () => goTo({ kind: 'block', card: sheet.card }) },
    ];
  }
  return <ChatSheet visible title={title} body={body} options={options} onClose={() => goTo(null)} />;
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 16, paddingBottom: 64 },
  flex: { flex: 1 },
  title: { ...heading(32), marginTop: 4 },
  lead: { ...text(15, '400', colors.muted), lineHeight: 22, marginTop: 6 },
  notice: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingVertical: 10, borderRadius: 14, backgroundColor: colors.lime },
  noticeText: { ...text(13, '600', colors.limeInk), flex: 1 },
  status: { backgroundColor: colors.bgRaised, borderRadius: radius.card, borderWidth: 1, borderColor: colors.line, padding: 14, gap: 10, ...lift },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  statusIcon: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.lime, alignItems: 'center', justifyContent: 'center' },
  statusTitle: { ...text(15, '800') },
  statusBody: { ...text(13, '500', colors.muted), lineHeight: 18, marginTop: 2 },
  editLink: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', paddingVertical: 4 },
  editText: { ...text(13, '700', colors.brand) },
  setup: { backgroundColor: colors.bgRaised, borderRadius: radius.card, borderWidth: 1, borderColor: colors.line, padding: 16, gap: 10, ...lift },
  setupHead: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  setupTitle: { ...heading(24) },
  setupBody: { ...text(14, '400', colors.muted), lineHeight: 20, marginTop: 4 },
  label: { ...text(13, '700', colors.muted), marginTop: 4 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  input: {
    ...text(16),
    minHeight: 72,
    backgroundColor: colors.bgRaised,
    borderRadius: radius.field,
    borderWidth: 1,
    borderColor: colors.field,
    paddingHorizontal: 12,
    paddingVertical: 10,
    textAlignVertical: 'top',
  },
  counter: { ...text(12, '600', colors.muted), alignSelf: 'flex-end' },
  privacy: { flexDirection: 'row', gap: 10, alignItems: 'flex-start', backgroundColor: colors.bg, borderRadius: 14, padding: 12 },
  privacyText: { ...text(13, '500', colors.text), lineHeight: 19, flex: 1 },
  warn: { ...text(13, '600', colors.warn), lineHeight: 19 },
  areaLock: { ...text(13, '600', colors.muted), lineHeight: 19 },
  error: { ...text(14, '600', colors.danger) },
  section: { gap: 12 },
  sectionTitle: { ...heading(24) },
  invite: { flexDirection: 'row', gap: 12, alignItems: 'flex-start', backgroundColor: colors.bgRaised, borderRadius: radius.card, borderWidth: 1, borderColor: colors.primary, padding: 14, ...lift },
  inviteName: { ...text(15, '800') },
  inviteMeta: { ...text(13, '600', colors.brand), marginTop: 2 },
  inviteActions: { flexDirection: 'row', gap: 8, marginTop: 10 },
  smallButton: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 999, paddingHorizontal: 16, minHeight: 38, justifyContent: 'center' },
  smallLime: { backgroundColor: colors.primary },
  smallLimeText: { ...text(14, '800', colors.primaryInk) },
  smallGhost: { borderWidth: 1, borderColor: colors.field, backgroundColor: colors.bgRaised },
  smallGhostText: { ...text(14, '700', colors.text) },
  segment: { flexDirection: 'row', backgroundColor: colors.bgSunken, borderRadius: 999, padding: 4, gap: 4 },
  segmentItem: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, borderRadius: 999, paddingVertical: 9 },
  segmentOn: { backgroundColor: colors.primary },
  segmentText: { ...text(14, '700', colors.muted) },
  segmentTextOn: { color: colors.primaryInk },
  filterRow: { gap: 8, paddingRight: 8 },
  filterWrap: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  divider: { width: 1, height: 22, backgroundColor: colors.line, marginHorizontal: 2 },
  hint: { ...text(13, '600', colors.link) },
  hintCenter: { ...text(13, '500', colors.muted), textAlign: 'center' },
});
