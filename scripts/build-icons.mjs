// Builds every app icon file from assets/brand/mova-wave.svg, the vector of the wave symbol
// in assets/legacy/logo-original.png (the owner's starter file, December 2026).
// The icon draws the same shape with a heavier line (ICON_WEIGHT) so it still reads at 29 px.
// Run: node scripts/build-icons.mjs
import { readFileSync } from 'node:fs';
import sharp from 'sharp';

const SRC = readFileSync('assets/brand/mova-wave.svg', 'utf8');
const [VW, VH] = SRC.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/).slice(1).map(Number);
const STROKE = Number(SRC.match(/stroke-width="([\d.]+)"/)[1]);
const PATH = SRC.match(/ d="([^"]+)"/)[1];
const LIME = '#BEE639';
const CHARCOAL = '#141414';
const ICON_WEIGHT = 1.8;
// Farthest point of the heavy mark from its bounding-box centre, as a share of its width.
// Keeps the mark inside Android's adaptive-icon safe zone (a 66 dp circle on a 108 dp canvas).
const EXTENT = 0.5072;

const pad = (STROKE * ICON_WEIGHT - STROKE) / 2;
const MW = VW + 2 * pad;
const MH = VH + 2 * pad;

function markSvg(color, width) {
  const h = (MH * width) / MW;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${h}" viewBox="0 0 ${MW} ${MH}"><path transform="translate(${pad} ${pad})" fill="none" stroke="${color}" stroke-width="${STROKE * ICON_WEIGHT}" stroke-linejoin="round" d="${PATH}"/></svg>`;
}

async function plate({ size, color, markWidth, background, radius = 0, file }) {
  const mark = await sharp(Buffer.from(markSvg(color, markWidth))).png().toBuffer();
  const base = { create: { width: size, height: size, channels: 4, background: background || { r: 0, g: 0, b: 0, alpha: 0 } } };
  let image = sharp(base).composite([{ input: mark, gravity: 'centre' }]);
  if (radius) {
    const flat = await image.png().toBuffer();
    const mask = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}"><rect width="${size}" height="${size}" rx="${radius}" fill="#fff"/></svg>`);
    image = sharp(flat).composite([{ input: mask, blend: 'dest-in' }]);
  }
  await image.png().toFile(file);
}

const safeWidth = Math.floor((1024 * (33 / 108) - 12) / EXTENT);

// iOS and default icon: full-bleed charcoal square; the system rounds the corners.
await plate({ size: 1024, color: LIME, markWidth: 760, background: CHARCOAL, file: 'assets/icon.png' });
await plate({ size: 1024, color: LIME, markWidth: 760, background: CHARCOAL, radius: 229, file: 'assets/icon-rounded.png' });
// Android adaptive icon: transparent foreground inside the safe zone, charcoal background colour in app.json.
await plate({ size: 1024, color: LIME, markWidth: safeWidth, file: 'assets/adaptive-icon.png' });
// Android 13+ themed icon: one-colour silhouette, the system tints it.
await plate({ size: 1024, color: '#FFFFFF', markWidth: safeWidth, file: 'assets/adaptive-icon-monochrome.png' });
// Splash: the mark on charcoal, matching splash.backgroundColor.
await plate({ size: 1284, color: LIME, markWidth: 560, background: CHARCOAL, file: 'assets/splash.png' });
// Browser tab.
await plate({ size: 196, color: LIME, markWidth: 160, background: CHARCOAL, radius: 40, file: 'assets/favicon.png' });
console.log(`icon files written (adaptive mark width ${safeWidth}px)`);
