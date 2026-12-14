const PLACEHOLDER = /your-anon|YOUR_PROJECT|example\.supabase/i;

export function resolveMode(env: {
  url?: string | null;
  anonKey?: string | null;
}): 'demo' | 'live' {
  const url = (env.url ?? '').trim();
  const key = (env.anonKey ?? '').trim();
  if (!url || !key) return 'demo';
  if (PLACEHOLDER.test(url) || PLACEHOLDER.test(key)) return 'demo';
  if (!/^https:\/\//.test(url)) return 'demo';
  return 'live';
}

export function currentMode(): 'demo' | 'live' {
  return resolveMode({
    url: process.env.EXPO_PUBLIC_SUPABASE_URL,
    anonKey: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY,
  });
}

export const DEMO_BANNER =
  'Demo mode · sample players for Davao and Tagum · nothing is saved to a server · not verified results';
