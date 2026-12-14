import { Image } from 'react-native';

const samples = {
  'sample:court': require('../../assets/samples/court.jpg'),
  'sample:run': require('../../assets/samples/run.jpg'),
  'sample:hike': require('../../assets/samples/hike.jpg'),
  'sample:ball': require('../../assets/samples/ball.jpg'),
  'sample:dance': require('../../assets/samples/dance.jpg'),
  'sample:park': require('../../assets/samples/park.jpg'),
  'sample:maya': require('../../assets/samples/portrait-a.jpg'),
  'sample:paolo': require('../../assets/samples/portrait-b.jpg'),
  'sample:shop-hero': require('../../assets/samples/shop-hero.jpg'),
  'sample:shop-train': require('../../assets/samples/shop-train.jpg'),
  'sample:shop-ride': require('../../assets/samples/shop-ride.jpg'),
  'sample:shop-gear': require('../../assets/samples/shop-gear.jpg'),
  'shop:product-tshirt.png': require('../../assets/shop/product-tshirt.png'),
  'shop:product-sports-bra.png': require('../../assets/shop/product-sports-bra.png'),
  'shop:product-shorts.png': require('../../assets/shop/product-shorts.png'),
  'shop:product-cap.png': require('../../assets/shop/product-cap.png'),
  'shop:product-backpack.png': require('../../assets/shop/product-backpack.png'),
  'shop:product-bottle.png': require('../../assets/shop/product-bottle.png'),
  'shop:product-paddle-ball.png': require('../../assets/shop/product-paddle-ball.png'),
  'shop:product-shoes.png': require('../../assets/shop/product-shoes.png'),
  'shop:product-socks.png': require('../../assets/shop/product-socks.png'),
} as const;

export type SampleKey = keyof typeof samples;

export function isSampleUrl(url: string | null | undefined): boolean {
  return Boolean(url && url.startsWith('sample:'));
}

export function resolveImage(url: string | null | undefined): number | { uri: string } | null {
  if (!url) return null;
  if (url in samples) return samples[url as SampleKey];
  return { uri: url };
}

export function assetUri(url: string): string | null {
  const resolved = resolveImage(url);
  if (!resolved) return null;
  if (typeof resolved === 'number') return Image.resolveAssetSource(resolved).uri ?? null;
  return resolved.uri;
}
