// Takes phone-sized pictures of MOVA's main screens in demo mode.
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const base = 'http://localhost:4173';
const pages = [
  ['1-home', '/'],
  ['2-feed', '/feed'],
  ['3-events', '/events'],
  ['4-event', '/event/evt-dink'],
  ['5-court-booking', '/court/ven-gym'],
  ['6-profile', '/profile'],
  ['7-shop', '/shop'],
];

mkdirSync('shots', { recursive: true });
const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, colorScheme: 'dark' });
const page = await context.newPage();
page.on('pageerror', (error) => console.log('page error:', error.message));

await page.goto(base + '/', { waitUntil: 'networkidle' });
await page.waitForTimeout(1500);
// Sign in as a sample player so the profile has data.
await page.goto(base + '/sign-in', { waitUntil: 'networkidle' });
await page.waitForTimeout(1000);
await page.getByLabel('Email').fill('paolo_reyes@demo.mova.app');
await page.getByLabel('Password').fill('demomova1');
await page.getByRole('button', { name: 'Sign in' }).click();
await page.waitForTimeout(2500);
console.log('signed in, now at', page.url());

for (const [name, path] of pages) {
  await page.goto(base + path, { waitUntil: 'networkidle' });
  await page.waitForTimeout(2000);
  await page.screenshot({ path: `shots/${name}.png` });
  await page.screenshot({ path: `shots/${name}-full.png`, fullPage: true });
  console.log('took', name);
}
await browser.close();
