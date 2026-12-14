// Builds every app icon file from assets/brand/mova-mark.svg, the vector of the owner's
// lime running-figure mark (drawn from assets/legacy/figure/logo-original.png).
// Run: node scripts/build-icons.mjs
import { readFileSync } from 'node:fs';
import sharp from 'sharp';

const MARK = readFileSync('assets/brand/mova-mark.svg', 'utf8');
const VIEW = MARK.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/);
const MW = Number(VIEW[1]);
const MH = Number(VIEW[2]);
const LIME = '#CEFD55';
const BLACK = '#000000';
// Farthest point of the mark from its bounding-box centre, in mark units. Used to keep the
// mark inside Android's adaptive-icon safe zone (a 66 dp circle on a 108 dp canvas).
const EXTENT = 343.73;

function markSvg(color) {
  return MARK.replace(/fill="#[0-9A-Fa-f]{6}"/g, `fill="${color}"`);
}

async function markPng(color, height) {
  const k = height / MH;
  return sharp(Buffer.from(markSvg(color)), { density: 72 * k * 2 })
    .resize(Math.round(MW * k), Math.round(height))
    .png()
    .toBuffer();
}

async function plate({ size, color, markHeight, background, radius = 0, file }) {
  const mark = await markPng(color, markHeight);
  const base = background
    ? { create: { width: size, height: size, channels: 4, background } }
    : { create: { width: size, height: size, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } };
  let image = sharp(base).composite([{ input: mark, gravity: 'centre' }]);
  if (radius) {
    const flat = await image.png().toBuffer();
    const mask = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}"><rect width="${size}" height="${size}" rx="${radius}" fill="#fff"/></svg>`);
    image = sharp(flat).composite([{ input: mask, blend: 'dest-in' }]);
  }
  if (background && !radius) image = sharp(await image.png().toBuffer()).flatten({ background });
  await image.png().toFile(file);
}

const safeHeight = Math.floor((1024 * (33 / 108) - 12) * (MH / EXTENT));

// iOS and default icon: full-bleed black square; the system rounds the corners.
await plate({ size: 1024, color: LIME, markHeight: 620, background: BLACK, file: 'assets/icon.png' });
await plate({ size: 1024, color: LIME, markHeight: 620, background: BLACK, radius: 229, file: 'assets/icon-rounded.png' });
// Android adaptive icon: transparent foreground inside the safe zone, black background colour in app.json.
await plate({ size: 1024, color: LIME, markHeight: safeHeight, file: 'assets/adaptive-icon.png' });
// Android 13+ themed icon: one-colour silhouette, the system tints it.
await plate({ size: 1024, color: '#FFFFFF', markHeight: safeHeight, file: 'assets/adaptive-icon-monochrome.png' });
// Splash: the mark on black, matching splash.backgroundColor.
await plate({ size: 1284, color: LIME, markHeight: 400, background: BLACK, file: 'assets/splash.png' });
// Browser tab.
await plate({ size: 196, color: LIME, markHeight: 132, background: BLACK, radius: 40, file: 'assets/favicon.png' });
console.log(`icon files written (adaptive mark height ${safeHeight}px)`);
