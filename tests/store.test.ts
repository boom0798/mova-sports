import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import app from '../app.json';
import eas from '../eas.json';
import { storeProblems } from '../app.config';
import { DELETE_ACCOUNT, PRIVACY, TERMS } from '../src/legal/content';

const ready = {
  icon: './assets/icon.png',
  android: { package: 'app.mova.social', adaptiveIcon: { foregroundImage: './assets/adaptive-icon.png' } },
  ios: { bundleIdentifier: 'app.mova.social' },
  extra: { eas: { projectId: 'abc' } },
};
const env = { EXPO_PUBLIC_SUPABASE_URL: 'https://abc.supabase.co', EXPO_PUBLIC_SUPABASE_ANON_KEY: 'key' };

describe('store readiness', () => {
  it('passes a build that has a backend, a contact email, icons and a project id', () => {
    expect(storeProblems(ready, env, () => true, 'help@example.com')).toEqual([]);
  });

  it('stops a production build that would open in demo mode or has no icon', () => {
    const problems = storeProblems({ ...ready, extra: {} }, { EXPO_PUBLIC_SUPABASE_URL: 'https://YOUR_PROJECT.supabase.co' }, () => false, '');
    expect(problems.join('\n')).toMatch(/demo mode/);
    expect(problems.join('\n')).toMatch(/contactEmail/);
    expect(problems.join('\n')).toMatch(/icon\.png is missing/);
    expect(problems.join('\n')).toMatch(/eas init/);
  });

  it('explains each permission and keeps the microphone off', () => {
    const picker = app.expo.plugins.find((item) => Array.isArray(item) && item[0] === 'expo-image-picker') as [string, Record<string, unknown>];
    expect(String(picker[1].cameraPermission)).toMatch(/camera when you take a photo/);
    expect(String(picker[1].photosPermission)).toMatch(/photo library/);
    expect(picker[1].microphonePermission).toBe(false);
    expect(app.expo.android.blockedPermissions).toContain('android.permission.RECORD_AUDIO');
    expect(app.expo).not.toHaveProperty('owner');
  });

  it('builds an app bundle for Google Play and lets EAS count build numbers', () => {
    expect(eas.cli.appVersionSource).toBe('remote');
    expect(eas.build.production.android.buildType).toBe('app-bundle');
  });

  it('has a privacy policy, terms and a deletion page that open without signing in', () => {
    for (const route of ['app/privacy.tsx', 'app/terms.tsx', 'app/delete-account.tsx']) expect(existsSync(route)).toBe(true);
    expect(PRIVACY.sections.map((item) => item.heading)).toEqual(expect.arrayContaining(['What you give us', 'Who we share it with', 'Your rights']));
    expect(TERMS.sections.flatMap((item) => item.body).join(' ')).toMatch(/no tolerance for objectionable content/);
    expect(DELETE_ACCOUNT.sections[0]?.body[0]).toMatch(/type DELETE/);
  });
});

describe('paid features stay hidden for the first store release', () => {
  it('is off unless a build turns it on', async () => {
    const { PAID_FEATURES } = await import('../src/domain/features');
    expect(PAID_FEATURES).toBe(false);
  });

  it.each([
    'app/(main)/checkout.tsx',
    'app/(main)/plus.tsx',
    'app/(main)/race/[id].tsx',
    'app/(main)/product/[slug].tsx',
    'app/(main)/court/[id].tsx',
    'app/(main)/venues.tsx',
    'app/(main)/owner.tsx',
    'app/(main)/(tabs)/shop.tsx',
    'app/(main)/(tabs)/courts.tsx',
  ])('%s sends people Home while hidden', (file) => {
    expect(readFileSync(file, 'utf8')).toMatch(/export default paidOnly\(/);
  });

  it('never sends a session RSVP to checkout while hidden', () => {
    const source = readFileSync('app/(main)/event/[id].tsx', 'utf8');
    expect(source).toMatch(/if \(PAID_FEATURES && item\.pricingType !== 'free'/);
    expect(readFileSync('app/(main)/create.tsx', 'utf8')).toMatch(/pricingType: PAID_FEATURES \? pricingType : 'free'/);
  });
});

describe('protecting the app from copying', () => {
  it('forbids copying in the terms and shows a copyright notice', async () => {
    const { TERMS, copyrightLine } = await import('../src/legal/content');
    expect(TERMS.sections.flatMap((item) => item.body).join(' ')).toMatch(/do not copy, rebuild or resell the app/);
    expect(copyrightLine(2026)).toMatch(/^© 2026 MOVA\. All rights reserved\./);
    expect(readFileSync('LICENSE', 'utf8')).toMatch(/All rights reserved/);
  });

  it('asks AI crawlers to stay off the preview site', () => {
    const robots = readFileSync('public/robots.txt', 'utf8');
    for (const bot of ['GPTBot', 'ClaudeBot', 'Google-Extended', 'CCBot']) expect(robots).toContain(`User-agent: ${bot}`);
  });

  it('caps how many rows a list asks for', () => {
    const source = readFileSync('src/data/supabaseApi.ts', 'utf8');
    expect(source).toMatch(/const LIST_CAP = 200;/);
    expect(source.match(/\.limit\(LIST_CAP\)/g)?.length).toBeGreaterThanOrEqual(3);
  });
});
