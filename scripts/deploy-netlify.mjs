// Builds the web export and publishes it to the Netlify site.
// Needs NETLIFY_AUTH_TOKEN in the environment (a Netlify personal access token). It is never printed.
// NETLIFY_SITE_ID is optional and defaults to the demo site. Pass --skip-build to upload the existing dist/.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const API = 'https://api.netlify.com/api/v1';
const token = process.env.NETLIFY_AUTH_TOKEN?.trim();
const site = process.env.NETLIFY_SITE_ID?.trim() || 'mova-davao.netlify.app';

if (!token) {
  console.error('NETLIFY_AUTH_TOKEN is not set. Nothing was uploaded.');
  process.exit(1);
}

process.on('uncaughtException', (error) => {
  console.error(`${error.message} Nothing was published.`);
  process.exit(1);
});

async function call(path, init = {}) {
  const response = await fetch(`${API}${path}`, { ...init, headers: { Authorization: `Bearer ${token}`, ...(init.headers ?? {}) } });
  const body = await response.text();
  if (!response.ok) {
    const hint = response.status === 401 ? 'The token was refused.' : response.status === 404 ? `The token cannot see the site ${site}.` : body.slice(0, 200);
    throw new Error(`Netlify answered ${response.status}. ${hint}`);
  }
  return body ? JSON.parse(body) : {};
}

const target = await call(`/sites/${site}`);
console.log(`Site: ${target.name} (${target.ssl_url ?? target.url})`);

if (!process.argv.includes('--skip-build')) {
  console.log('Building the web export…');
  execFileSync('npx', ['expo', 'export', '--platform', 'web'], { stdio: 'inherit' });
}
if (!existsSync('dist/index.html')) {
  console.error('dist/index.html is missing. Nothing was uploaded.');
  process.exit(1);
}
const bundle = /_expo\/static\/js\/web\/[^"]+/.exec(readFileSync('dist/index.html', 'utf8'))?.[0];

const zip = join(mkdtempSync(join(tmpdir(), 'mova-deploy-')), 'site.zip');
execFileSync('zip', ['-qr', zip, '.'], { cwd: 'dist' });

console.log('Uploading…');
let deploy = await call(`/sites/${target.id}/deploys`, { method: 'POST', headers: { 'Content-Type': 'application/zip' }, body: readFileSync(zip) });
for (let attempt = 0; attempt < 60 && !['ready', 'error'].includes(deploy.state); attempt += 1) {
  await new Promise((resolve) => setTimeout(resolve, 3000));
  deploy = await call(`/deploys/${deploy.id}`);
}
if (deploy.state !== 'ready') {
  console.error(`Deploy ${deploy.id} ended as "${deploy.state}". ${deploy.error_message ?? ''}`);
  process.exit(1);
}

const live = await (await fetch(`${target.ssl_url ?? target.url}/`, { cache: 'no-store' })).text();
if (bundle && !live.includes(bundle)) {
  console.error(`Deploy ${deploy.id} is ready, but the site is not serving the new build yet.`);
  process.exit(1);
}
console.log(`Published. ${target.ssl_url ?? target.url} is serving deploy ${deploy.id}.`);
