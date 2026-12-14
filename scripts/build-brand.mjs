// Builds the wordmark and link preview from the wave logo without redrawing it.
// assets/logo-original.png  wave mark and MOVA wordmark on white
// App icons, splash and favicon come from the running-figure mark: see scripts/build-icons.mjs.
import sharp from 'sharp';

const LOGO = 'assets/logo-original.png';

// Wordmark: crop the white margin and turn the white paper transparent. Each pixel keeps the
// colour it shows on white, so the artwork is unchanged and no off-white box shows around it.
const logoBox = { left: 102 - 28, top: 435 - 28, width: 1158 - 102 + 56, height: 867 - 435 + 56 };
const logo = await sharp(LOGO).extract(logoBox).resize({ width: 720 }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
const PAPER = 246;
const cut = Buffer.alloc(logo.info.width * logo.info.height * 4);
for (let index = 0; index < logo.info.width * logo.info.height; index += 1) {
  const r = logo.data[index * 3];
  const g = logo.data[index * 3 + 1];
  const b = logo.data[index * 3 + 2];
  const alpha = Math.min(1, Math.max(0, 1 - Math.min(r, g, b) / PAPER));
  const lift = (value) => (alpha === 0 ? 0 : Math.round(Math.min(255, Math.max(0, (value - 255 * (1 - alpha)) / alpha))));
  cut[index * 4] = lift(r);
  cut[index * 4 + 1] = lift(g);
  cut[index * 4 + 2] = lift(b);
  cut[index * 4 + 3] = Math.round(alpha * 255);
}
await sharp(cut, { raw: { width: logo.info.width, height: logo.info.height, channels: 4 } }).png().toFile('assets/wordmark.png');

// Link preview: the wordmark centred on white.
const mark = await sharp(LOGO).extract(logoBox).resize({ height: 400 }).toBuffer();
await sharp({ create: { width: 1200, height: 630, channels: 3, background: '#FFFFFF' } })
  .composite([{ input: mark, gravity: 'centre' }])
  .png()
  .toFile('public/og.png');

console.log('brand files written');
