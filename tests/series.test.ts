import { describe, expect, it } from 'vitest';
import { createDemoApi, type DemoStorage } from '../src/data/demoStore';
import { DEMO_SERIES_ID, DEMO_TBD_EVENT_ID } from '../src/data/demoSeed';
import {
  collapseSeries,
  checkInProblem,
  extendProblem,
  extensionStarts,
  repeatProblem,
  seriesLabel,
  sortUpcoming,
  targetWeekLabel,
  tbdPlaceholder,
  ticketDate,
  upcomingWeeks,
  weeklyStarts,
  whenLabel,
} from '../src/domain/series';
import type { CreateEventInput } from '../src/domain/types';
import { validateEvent } from '../src/domain/validate';

function memory(): DemoStorage {
  const bag = new Map<string, string>();
  return {
    getItem: (key) => bag.get(key) ?? null,
    setItem: (key, value) => void bag.set(key, value),
    removeItem: (key) => void bag.delete(key),
  };
}

function local(iso: string, timeZone: string) {
  return new Intl.DateTimeFormat('en-CA', { timeZone, weekday: 'short', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(iso));
}

const future = (days: number) => new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();

function input(patch: Partial<CreateEventInput> = {}): CreateEventInput {
  return {
    title: 'Tuesday track',
    sport: 'running',
    city: 'davao',
    description: 'Easy laps.',
    startsAt: future(3),
    timezone: 'Asia/Manila',
    locationName: 'Davao track oval',
    address: '',
    lat: null,
    lng: null,
    capacity: 10,
    communityId: null,
    ...patch,
  };
}

describe('weekly series helpers', () => {
  it('makes one start a week at the same Manila time', () => {
    const starts = weeklyStarts('2026-12-19T10:30:00.000Z', 4, 'Asia/Manila');
    expect(starts).toEqual(['2026-12-19T10:30:00.000Z', '2026-12-26T10:30:00.000Z', '2027-01-02T10:30:00.000Z', '2027-01-09T10:30:00.000Z']);
  });

  it('keeps the wall-clock time across a clock change', () => {
    // 6:30 PM in New York; clocks move forward on Sunday 14 March 2027.
    const starts = weeklyStarts('2027-03-06T23:30:00.000Z', 3, 'America/New_York');
    expect(starts.map((iso) => local(iso, 'America/New_York').slice(-5))).toEqual(['18:30', '18:30', '18:30']);
    expect(starts).toEqual(['2027-03-06T23:30:00.000Z', '2027-03-13T23:30:00.000Z', '2027-03-20T22:30:00.000Z']);
  });

  it('extends from the last session', () => {
    expect(extensionStarts('2027-01-09T10:30:00.000Z', 2, 'Asia/Manila')).toEqual(['2027-01-16T10:30:00.000Z', '2027-01-23T10:30:00.000Z']);
  });

  it('allows 1 to 12 weeks at creation and 26 weeks in all', () => {
    expect(repeatProblem(8)).toBeNull();
    expect(repeatProblem(1)).toBeNull();
    expect(repeatProblem(0)).toMatch(/between 1 and 12/);
    expect(repeatProblem(13)).toMatch(/between 1 and 12/);
    expect(repeatProblem(2.5)).toMatch(/between 1 and 12/);
    expect(extendProblem(8, 4)).toBeNull();
    expect(extendProblem(22, 4)).toBeNull();
    expect(extendProblem(24, 4)).toBe('A weekly series can run up to 26 weeks. You can add 2 more.');
    expect(extendProblem(26, 4)).toMatch(/Start a new one/);
    expect(extendProblem(4, 0)).toMatch(/between 1 and 12/);
  });

  it('says how a series repeats', () => {
    expect(seriesLabel('2026-12-19T23:00:00.000Z', 'Asia/Manila', 3, 8)).toBe('Every Sunday · week 3 of 8');
    expect(seriesLabel('2026-12-19T10:30:00.000Z', 'Asia/Manila', 1, 4)).toBe('Every Saturday · week 1 of 4');
  });

  it('keeps one card per series and puts TBD sessions last', () => {
    const events = [
      { id: 'tbd', seriesId: null, startsAt: '2026-12-20T15:59:00.000Z', dateTbd: true },
      { id: 'w2', seriesId: 's', startsAt: '2026-12-26T10:30:00.000Z', dateTbd: false },
      { id: 'one', seriesId: null, startsAt: '2026-12-27T10:30:00.000Z', dateTbd: false },
      { id: 'w1', seriesId: 's', startsAt: '2026-12-19T10:30:00.000Z', dateTbd: false },
    ];
    expect(collapseSeries(sortUpcoming(events)).map((event) => event.id)).toEqual(['w1', 'one', 'tbd']);
  });
});

describe('date to be decided', () => {
  it('keeps the end of the target week as a stand-in', () => {
    expect(tbdPlaceholder('2026-12-21')).toBe('2026-12-27T15:59:00.000Z');
    expect(local(tbdPlaceholder('2026-12-21'), 'Asia/Manila')).toContain('Sun');
    expect(() => tbdPlaceholder('next week')).toThrow();
  });

  it('labels the target week and never shows the stand-in as a date', () => {
    const event = { startsAt: tbdPlaceholder('2026-12-28'), timezone: 'Asia/Manila', dateTbd: true };
    expect(targetWeekLabel(event.startsAt, event.timezone)).toBe('Week of Dec 28');
    expect(whenLabel(event)).toBe('Date TBD · week of Dec 28');
    expect(ticketDate(event)).toEqual({ weekday: 'DATE', day: 'TBD', month: 'DEC', time: 'Time to be decided' });
    expect(ticketDate({ ...event, dateTbd: false }).day).toBe('3');
    expect(whenLabel({ startsAt: '2026-12-19T10:30:00.000Z', timezone: 'Asia/Manila', dateTbd: false })).toContain('PHT');
  });

  it('offers the weeks ahead starting on Monday', () => {
    const weeks = upcomingWeeks(new Date('2026-12-16T04:00:00.000Z'), 3);
    expect(weeks.map((week) => week.value)).toEqual(['2026-12-14', '2026-12-21', '2026-12-28']);
    expect(weeks[0]?.label).toBe('This week · Dec 14 – 20');
    expect(weeks[2]?.label).toBe('Dec 28 – Jan 3');
  });

  it('holds check-in until there is a date', () => {
    expect(checkInProblem({ dateTbd: true })).toMatch(/sets the date/);
    expect(checkInProblem({ dateTbd: false })).toBeNull();
  });

  it('cannot repeat a session with no date', () => {
    expect(validateEvent(input({ dateTbd: true, repeatWeeks: 4 }))).toMatch(/cannot repeat/);
    expect(validateEvent(input({ repeatWeeks: 20 }))).toMatch(/between 1 and 12/);
    expect(validateEvent(input({ repeatWeeks: 8 }))).toBeNull();
  });
});

describe('demo store: weekly series and TBD sessions', () => {
  it('creates one session a week with one series id', async () => {
    const api = createDemoApi(memory());
    await api.signInDemo('demo-maya');
    const first = await api.createEvent(input({ repeatWeeks: 8 }));
    expect(first.seriesId).toBeTruthy();
    expect(first.seriesIndex).toBe(1);
    expect(first.seriesCount).toBe(8);
    const series = await api.listSeries(first.seriesId!);
    expect(series).toHaveLength(8);
    expect(new Set(series.map((event) => event.id)).size).toBe(8);
    expect(series.map((event) => event.seriesIndex)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(Date.parse(series[1]!.startsAt) - Date.parse(series[0]!.startsAt)).toBe(7 * 24 * 60 * 60 * 1000);
    // Each week keeps its own RSVPs.
    await api.signInDemo('demo-liza');
    await api.rsvp(series[2]!.id);
    expect((await api.getEvent(series[2]!.id))?.goingCount).toBe(1);
    expect((await api.getEvent(series[3]!.id))?.goingCount).toBe(0);
  });

  it('lets only the host add weeks, up to 26', async () => {
    const api = createDemoApi(memory());
    await api.signInDemo('demo-maya');
    const first = await api.createEvent(input({ repeatWeeks: 12 }));
    await api.signInDemo('demo-paolo');
    await expect(api.extendSeries(first.seriesId!, 4)).rejects.toThrow(/Only the host/);
    await api.signInDemo('demo-maya');
    const added = await api.extendSeries(first.seriesId!, 4);
    expect(added.map((event) => event.seriesIndex)).toEqual([13, 14, 15, 16]);
    expect(added[0]?.seriesCount).toBe(16);
    await api.extendSeries(first.seriesId!, 8);
    await expect(api.extendSeries(first.seriesId!, 4)).rejects.toThrow(/up to 26 weeks/);
    expect(await api.listSeries(first.seriesId!)).toHaveLength(24);
  });

  it('shows TBD sessions after dated ones and refuses check-in until the date is set', async () => {
    const api = createDemoApi(memory());
    await api.signInDemo('demo-paolo');
    const upcoming = await api.listEvents({ city: 'all', sport: 'all', when: 'upcoming' });
    const firstTbd = upcoming.findIndex((event) => event.dateTbd);
    expect(firstTbd).toBeGreaterThan(0);
    expect(upcoming.slice(firstTbd).every((event) => event.dateTbd)).toBe(true);
    const tbd = upcoming.find((event) => event.id === DEMO_TBD_EVENT_ID)!;
    expect(tbd.goingCount).toBe(2);
    await expect(api.checkIn(tbd.id, `mova1.${tbd.id}.demo-bea.seed`)).rejects.toThrow(/sets the date/);
    await expect(api.markAttended(tbd.id, 'demo-bea')).rejects.toThrow(/sets the date/);
  });

  it('lets only the host set the date, and tells everyone who joined', async () => {
    const api = createDemoApi(memory());
    await api.signInDemo('demo-maya');
    await api.rsvp(DEMO_TBD_EVENT_ID);
    await expect(api.setEventDate(DEMO_TBD_EVENT_ID, future(10))).rejects.toThrow(/Only the host/);
    await api.signInDemo('demo-paolo');
    await expect(api.setEventDate(DEMO_TBD_EVENT_ID, future(-1))).rejects.toThrow(/has not passed/);
    const when = future(10);
    const dated = await api.setEventDate(DEMO_TBD_EVENT_ID, when);
    expect(dated.dateTbd).toBe(false);
    expect(dated.startsAt).toBe(when);
    await expect(api.setEventDate(DEMO_TBD_EVENT_ID, future(12))).rejects.toThrow(/already has a date/);
    expect(await api.checkIn(DEMO_TBD_EVENT_ID, `mova1.${DEMO_TBD_EVENT_ID}.demo-bea.seed`)).toMatchObject({ already: false });
    for (const player of ['demo-maya', 'demo-bea', 'demo-amina']) {
      await api.signInDemo(player);
      const notes = (await api.listNotifications()).filter((note) => note.type === 'date_set');
      expect(notes).toHaveLength(1);
      expect(notes[0]?.body).toMatch(/^Coast road long run is on /);
    }
    await api.signInDemo('demo-paolo');
    expect((await api.listNotifications()).some((note) => note.type === 'date_set')).toBe(false);
  });

  it('seeds a weekly series of 8 and a TBD session for Paolo', async () => {
    const api = createDemoApi(memory());
    await api.signInDemo('demo-paolo');
    const series = await api.listSeries(DEMO_SERIES_ID);
    expect(series).toHaveLength(8);
    expect(series.every((event) => event.hostId === 'demo-paolo' && !event.dateTbd)).toBe(true);
    expect(seriesLabel(series[0]!.startsAt, series[0]!.timezone, 1, 8)).toBe('Every Saturday · week 1 of 8');
    const tbd = await api.getEvent(DEMO_TBD_EVENT_ID);
    expect(tbd?.dateTbd).toBe(true);
    expect(tbd?.hostId).toBe('demo-paolo');
    expect(await api.getEvent('evt-5k')).not.toBeNull();
    expect(await api.getEvent('evt-dink')).not.toBeNull();
  });

  it('adds the new fields and sample sessions to older saved demo data', async () => {
    const storage = memory();
    const api = createDemoApi(storage);
    await api.signInDemo('demo-paolo');
    const saved = JSON.parse(storage.getItem('mova.demo.v1')!) as { events: Record<string, unknown>[] };
    saved.events = saved.events
      .filter((event) => !event.seriesId && !event.dateTbd)
      .map((event) => {
        const { seriesId: _a, seriesIndex: _b, dateTbd: _c, ...rest } = event;
        return rest;
      });
    storage.setItem('mova.demo.v1', JSON.stringify(saved));
    const reloaded = createDemoApi(storage);
    const dink = await reloaded.getEvent('evt-dink');
    expect(dink).toMatchObject({ seriesId: null, seriesIndex: null, seriesCount: null, dateTbd: false });
    expect(await reloaded.listSeries(DEMO_SERIES_ID)).toHaveLength(8);
    expect((await reloaded.getEvent(DEMO_TBD_EVENT_ID))?.dateTbd).toBe(true);
  });
});
