import { describe, expect, it } from 'vitest';
import { createDemoApi } from '../src/data/demoStore';
import { kudosProblem, kudosReasonText, reliabilityLine, summarize } from '../src/domain/kudos';

const now = new Date('2026-12-15T02:00:00Z');

describe('kudos rules', () => {
  it('opens at the start and closes after two weeks, for people who were there', () => {
    expect(kudosProblem({ startsAt: '2026-12-16T00:00:00Z', now, wasThere: true })).toBe('Kudos open once the session starts.');
    expect(kudosProblem({ startsAt: '2026-11-20T00:00:00Z', now, wasThere: true })).toBe('Kudos close two weeks after a session.');
    expect(kudosProblem({ startsAt: '2026-12-13T00:00:00Z', now, wasThere: false })).toBe('Only players who were there can give kudos.');
    expect(kudosProblem({ startsAt: '2026-12-13T00:00:00Z', now, wasThere: true })).toBeNull();
  });

  it('turns server reasons into words', () => {
    expect(kudosReasonText(null)).toBeNull();
    expect(kudosReasonText('not_there')).toBe('Only players who were there can give kudos.');
    expect(kudosReasonText('something_new')).toBe('Kudos are closed for this session.');
  });

  it('sums kudos and writes a reliability line', () => {
    const summary = summarize([
      { giverId: 'a', kind: 'on_time' },
      { giverId: 'a', kind: 'good_sport' },
      { giverId: 'b', kind: 'on_time' },
    ]);
    expect(summary).toEqual({ total: 3, byKind: { on_time: 2, good_sport: 1, team_player: 0 }, givers: 2 });
    expect(reliabilityLine(summary)).toBe('2 players said they were on time.');
    expect(reliabilityLine(summarize([{ giverId: 'a', kind: 'team_player' }]))).toBe('1 kudos from 1 player.');
    expect(reliabilityLine(summarize([]))).toBe('No kudos yet. They come from players after a session.');
  });
});

describe('kudos in demo mode', () => {
  it('lets players who were there give and take back kudos, and nobody else', async () => {
    const api = createDemoApi();
    await api.signIn('paolo_reyes@demo.mova.app', 'demomova1');
    const roster = await api.kudosRoster('past-pb-1');
    expect(roster.canGive).toBe(true);
    expect(roster.people.map((person) => person.userId)).toContain('demo-bea');
    expect(roster.people.some((person) => person.userId === 'demo-paolo')).toBe(false);
    expect(await api.toggleKudos('past-pb-1', 'demo-bea', 'good_sport')).toBe(true);
    expect((await api.kudosRoster('past-pb-1')).people.find((person) => person.userId === 'demo-bea')?.given).toEqual(['good_sport']);
    expect(await api.toggleKudos('past-pb-1', 'demo-bea', 'good_sport')).toBe(false);
    await expect(api.toggleKudos('past-pb-1', 'demo-paolo', 'on_time')).rejects.toThrow('Kudos are for other players.');
    await expect(api.toggleKudos('past-pb-1', 'demo-kenji', 'on_time')).rejects.toThrow('They were not at this session.');
    await expect(api.toggleKudos('evt-dink', 'demo-maya', 'on_time')).rejects.toThrow('Kudos open once the session starts.');
    const summary = await api.kudosSummary('demo-paolo');
    expect(summary.total).toBeGreaterThan(5);
    expect(summary.byKind.on_time).toBeGreaterThan(0);
  });
});
