// Builds the app's brand files from the two approved references without redrawing them.
// assets/logo-original.png  wave mark and MOVA wordmark on white
// assets/icon-original.jpg  app icon: black rounded square with the white and lime mark
import sharp from 'sharp';

const LOGO = 'assets/logo-original.png';
const ICON = 'assets/icon-original.jpg';
const PLATE = { r: 10, g: 10, b: 10 };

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

// Icon: crop to the rounded square, then treat only the white outside its corners.
const iconBox = { left: 69, top: 73, width: 954 - 69 + 1, height: 962 - 73 + 1 };
const { data, info } = await sharp(ICON).extract(iconBox).resize(1024, 1024, { fit: 'fill' }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const { width, height } = info;
const outside = new Uint8Array(width * height);
const stack = [0, width - 1, (height - 1) * width, height * width - 1];
const isPaper = (index) => {
  const offset = index * 4;
  return data[offset] > 110 && data[offset + 1] > 110 && data[offset + 2] > 110;
};
while (stack.length) {
  const index = stack.pop();
  if (outside[index] || !isPaper(index)) continue;
  outside[index] = 1;
  const x = index % width;
  const y = (index - x) / width;
  if (x > 0) stack.push(index - 1);
  if (x < width - 1) stack.push(index + 1);
  if (y > 0) stack.push(index - width);
  if (y < height - 1) stack.push(index + width);
}
const square = Buffer.from(data);
const rounded = Buffer.from(data);
for (let index = 0; index < outside.length; index += 1) {
  if (!outside[index]) continue;
  const offset = index * 4;
  square[offset] = PLATE.r;
  square[offset + 1] = PLATE.g;
  square[offset + 2] = PLATE.b;
  rounded[offset + 3] = 0;
}
const raw = { raw: { width, height, channels: 4 } };
await sharp(square, raw).removeAlpha().png().toFile('assets/icon.png');
await sharp(rounded, raw).png().toFile('assets/icon-rounded.png');
await sharp(rounded, raw).resize(196, 196).png().toFile('assets/favicon.png');

// Android adaptive icon: the same square inside the safe zone on its own black.
const inner = await sharp(square, raw).removeAlpha().resize(820, 820).png().toBuffer();
await sharp({ create: { width: 1024, height: 1024, channels: 3, background: PLATE } })
  .composite([{ input: inner, gravity: 'centre' }])
  .png()
  .toFile('assets/adaptive-icon.png');

// Link preview: the wordmark centred on white.
const mark = await sharp(LOGO).extract(logoBox).resize({ height: 400 }).toBuffer();
await sharp({ create: { width: 1200, height: 630, channels: 3, background: '#FFFFFF' } })
  .composite([{ input: mark, gravity: 'centre' }])
  .png()
  .toFile('public/og.png');

// Splash: the wordmark with room around it, on the white launch screen.
const launch = await sharp(LOGO).extract(logoBox).resize({ width: 760 }).toBuffer();
await sharp({ create: { width: 1284, height: 1284, channels: 3, background: '#FFFFFF' } })
  .composite([{ input: launch, gravity: 'centre' }])
  .png()
  .toFile('assets/splash.png');
console.log('brand files written');
