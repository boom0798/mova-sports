// Takes phone-sized pictures of MOVA screens in demo mode. Which screens comes from pages.json.
import { chromium } from 'playwright';
import { mkdirSync, readFileSync } from 'node:fs';

const base = 'http://localhost:4173';
const plan = JSON.parse(readFileSync(new URL('./pages.json', import.meta.url), 'utf8'));

mkdirSync('shots', { recursive: true });
const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, colorScheme: 'dark', acceptDownloads: true });
const page = await context.newPage();
page.on('pageerror', (error) => console.log('page error:', error.message));

await page.goto(base + '/', { waitUntil: 'networkidle' });
await page.waitForTimeout(1500);
if (plan.email) {
  await page.goto(base + '/sign-in', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1000);
  await page.getByLabel('Email').fill(plan.email);
  await page.getByLabel('Password').fill('demomova1');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.waitForTimeout(2500);
  console.log('signed in, now at', page.url());
}

for (const step of plan.pages) {
  if (step.path) {
    await page.goto(base + step.path, { waitUntil: 'networkidle' });
    await page.waitForTimeout(2000);
  }
  if (step.upload) {
    await page.locator('input[type=file]').first().setInputFiles(step.upload);
    await page.waitForTimeout(2500);
  }
  for (const label of step.click ?? []) {
    await page.getByRole(step.role ?? 'button', { name: label, exact: false }).first().click();
    await page.waitForTimeout(step.wait ?? 1200);
  }
  if (step.scroll) {
    await page.mouse.wheel(0, step.scroll);
    await page.waitForTimeout(800);
  }
  if (step.download) {
    const [download] = await Promise.all([page.waitForEvent('download', { timeout: 20000 }), page.getByRole('button', { name: step.download }).first().click()]);
    await download.saveAs(`shots/${step.name}-download.png`);
    console.log('downloaded', step.name);
    await page.waitForTimeout(1000);
  }
  await page.screenshot({ path: `shots/${step.name}.png` });
  if (step.full) await page.screenshot({ path: `shots/${step.name}-full.png`, fullPage: true });
  console.log('took', step.name);
}
await browser.close();
