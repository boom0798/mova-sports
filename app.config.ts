import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import type { ConfigContext, ExpoConfig } from 'expo/config';
import legal from './src/legal/legal.json';

const PLACEHOLDER = /your-anon|YOUR_PROJECT|example\.supabase/i;

/**
 * Everything a store build needs that the repo can check. A production build on EAS stops with this list
 * rather than shipping the demo app or a build with no icon. Run `npm run store:check` to see it locally.
 */
export function storeProblems(
  config: Pick<ExpoConfig, 'icon' | 'android' | 'ios' | 'owner' | 'extra'>,
  env: Record<string, string | undefined>,
  fileExists: (path: string) => boolean,
  contactEmail: string,
): string[] {
  const problems: string[] = [];
  const url = (env.EXPO_PUBLIC_SUPABASE_URL ?? '').trim();
  const key = (env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '').trim();
  if (!/^https:\/\//.test(url) || !key || PLACEHOLDER.test(url) || PLACEHOLDER.test(key)) {
    problems.push('EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY are not set, so the build would open in demo mode. Add them as EAS environment variables for production.');
  }
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(contactEmail)) {
    problems.push('contactEmail in src/legal/legal.json is empty. The privacy policy, terms and account deletion page need a support email.');
  }
  const icons = [config.icon, config.android?.adaptiveIcon?.foregroundImage].filter((item): item is string => Boolean(item));
  for (const icon of icons) {
    if (!fileExists(icon)) problems.push(`The app icon file ${icon} is missing. Merge the icon pull request or restore the file.`);
  }
  const projectId = (config.extra as { eas?: { projectId?: string } } | undefined)?.eas?.projectId;
  if (!projectId) problems.push('No EAS project id. Run `npx eas init` once while signed in to the Expo account that owns MOVA.');
  if (!config.ios?.bundleIdentifier || !config.android?.package) problems.push('The iOS bundle identifier or the Android package is missing in app.json.');
  return problems;
}

export default ({ config }: ConfigContext): ExpoConfig => {
  const expo = config as ExpoConfig;
  const checking = process.env.MOVA_STORE_CHECK === '1' || (process.env.EAS_BUILD === 'true' && process.env.EAS_BUILD_PROFILE === 'production');
  if (checking) {
    const problems = storeProblems(expo, process.env, (path) => existsSync(resolve(__dirname, path)), legal.contactEmail);
    if (problems.length > 0) {
      throw new Error(`MOVA is not ready for a store build yet:\n- ${problems.join('\n- ')}`);
    }
  }
  return expo;
};
