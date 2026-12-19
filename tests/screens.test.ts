import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { queryError, queryView } from '../src/domain/queryView';

const idle = { data: null, error: null, loading: false };

describe('queryView', () => {
  it('shows loading only before the first data arrives', () => {
    expect(queryView({ ...idle, loading: true })).toBe('loading');
    expect(queryView({ ...idle, data: [], loading: true })).toBe('ready');
  });

  it('shows an error if any query failed, even while another loads', () => {
    expect(queryView({ ...idle, loading: true }, { ...idle, error: 'boom' })).toBe('error');
  });

  it('treats an empty list as ready, so the screen can say it is empty', () => {
    expect(queryView({ ...idle, data: [] })).toBe('ready');
  });

  it('turns network failures into plain words', () => {
    expect(queryError({ ...idle, error: 'TypeError: Failed to fetch' })).toBe('Check your connection, then try again.');
    expect(queryError({ ...idle, error: 'Session is full.' })).toBe('Session is full.');
    expect(queryError(idle)).toBeNull();
  });
});

describe('screens with data', () => {
  const screens = [
    'app/(main)/checkout.tsx',
    'app/(main)/settings.tsx',
    'app/(main)/plus.tsx',
    'app/(main)/race/[id].tsx',
    'app/(main)/(tabs)/shop.tsx',
    'app/(main)/(tabs)/feed.tsx',
    'app/(main)/(tabs)/discover.tsx',
    'app/(main)/(tabs)/profile.tsx',
  ];

  it.each(screens)('%s shows loading and error states', (file) => {
    const source = readFileSync(join(import.meta.dirname, '..', file), 'utf8');
    expect(source).toContain('<QueryStatus');
  });

  it('the feed no longer says it is empty while it is still loading', () => {
    const source = readFileSync(join(import.meta.dirname, '..', 'app/(main)/(tabs)/feed.tsx'), 'utf8');
    expect(source).toMatch(/posts\.data && !posts\.error && activity\.length === 0/);
  });

  it('lets a post photo be framed, and shows that framing on the card', () => {
    const create = readFileSync(join(import.meta.dirname, '..', 'app/(main)/create.tsx'), 'utf8');
    const photo = readFileSync(join(import.meta.dirname, '..', 'src/ui/photo.tsx'), 'utf8');
    const card = readFileSync(join(import.meta.dirname, '..', 'src/ui/feed.tsx'), 'utf8');
    const profileCard = readFileSync(join(import.meta.dirname, '..', 'src/ui/cards.tsx'), 'utf8');
    expect(create).toContain('mediaFraming');
    expect(create).toContain('adjustable={kind === \'post\' || kind === \'invite\'}');
    expect(photo).toContain('<CropEditor');
    expect(card).toContain('framing={post.media[0].framing}');
    expect(profileCard).toContain('framing={post.media[0].framing}');
  });
});
