/**
 * Development-only seed. Creates a few labeled demo accounts and one sample
 * community. Refuses to run without SUPABASE_SERVICE_ROLE_KEY.
 *
 *   npm run seed:demo
 *
 * The rich Davao/Tagum sample used in the UI lives in demo mode and does not
 * need this script. Do not point this at a production project.
 */
import { createClient } from '@supabase/supabase-js';
import { readFileSync, existsSync } from 'node:fs';

function loadEnv() {
  const path = '.env';
  if (!existsSync(path)) return;
  for (const line of readFileSync(path, 'utf8').split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    const value = trimmed.slice(eq + 1).trim();
    if (!process.env[key]) process.env[key] = value;
  }
}

loadEnv();

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !serviceKey || serviceKey.includes('your-') || url.includes('YOUR_PROJECT')) {
  console.error('Set EXPO_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env. The service role stays on this machine.');
  process.exit(1);
}

const admin = createClient(url, serviceKey, { auth: { persistSession: false } });

const players = [
  { email: 'maya@demo.mova.app', username: 'maya_demo', name: 'Maya Demo', city: 'davao' },
  { email: 'paolo@demo.mova.app', username: 'paolo_demo', name: 'Paolo Demo', city: 'tagum' },
  { email: 'liza@demo.mova.app', username: 'liza_demo', name: 'Liza Demo', city: 'davao' },
];

const ids = [];
for (const player of players) {
  const created = await admin.auth.admin.createUser({
    email: player.email,
    password: 'demomova1',
    email_confirm: true,
    user_metadata: { display_name: player.name, username: player.username, city: player.city },
  });
  if (created.error && !created.error.message.toLowerCase().includes('already')) {
    console.error(created.error.message);
    process.exit(1);
  }
  const list = await admin.auth.admin.listUsers();
  const found = list.data.users.find((user) => user.email === player.email);
  if (!found) {
    console.error(`Could not find ${player.email} after create.`);
    process.exit(1);
  }
  ids.push({ ...player, id: found.id });
  const updated = await admin.from('profiles').update({
    is_demo: true,
    bio: 'Demo player. Seeded for development. Not a real person and not a verified result.',
    display_name: player.name,
    city: player.city,
    sports: player.city === 'tagum' ? ['running'] : ['pickleball'],
  }).eq('id', found.id);
  if (updated.error) {
    console.error(updated.error.message);
    process.exit(1);
  }
}

const maya = ids[0];
const existing = await admin.from('communities').select('id').eq('name', '[DEMO] Davao Sunrise Pickleball').maybeSingle();
let communityId = existing.data?.id;
if (!communityId) {
  const community = await admin.from('communities').insert({
    name: '[DEMO] Davao Sunrise Pickleball',
    city: 'davao',
    sport: 'pickleball',
    description: 'Demo community for local development. Not a real club.',
    created_by: maya.id,
  }).select('id').single();
  if (community.error) {
    console.error(community.error.message);
    process.exit(1);
  }
  communityId = community.data.id;
  await admin.from('community_members').insert(
    ids.map((player, index) => ({
      community_id: communityId,
      user_id: player.id,
      role: index === 0 ? 'owner' : 'member',
    })),
  );
  await admin.from('posts').insert({
    author_id: maya.id,
    community_id: communityId,
    city: 'davao',
    sport: 'pickleball',
    body: '[DEMO] Courts at People\'s Park after 6. This post is sample data.',
  });
}

console.log('Demo seed ready. Sign in as maya@demo.mova.app / demomova1');
console.log('Every seeded profile is marked is_demo and says Demo player.');
