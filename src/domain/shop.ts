export const SHOP_CATEGORIES = ['Running', 'Training', 'Outdoor', 'Racket Sports', 'Cycling', 'Accessories'] as const;

export const COLOR_PRESETS = [
  { name: 'Black', hex: '#141414' },
  { name: 'White', hex: '#F7FBF2' },
  { name: 'Lime', hex: '#BEE639' },
  { name: 'Charcoal', hex: '#3A3A3A' },
  { name: 'Forest green', hex: '#2F4A16' },
] as const;

export interface ColorVariant {
  name: string;
  hex: string;
  imageUrl: string | null;
  stock: Record<string, number>;
}

export interface SaveProductInput {
  id?: string;
  type: string;
  name: string;
  category: string;
  pricePhp: number;
  sizes: string[];
  colors: ColorVariant[];
  isNew: boolean;
}

export interface ShopProduct {
  id: string;
  type: string;
  name: string;
  category: string;
  categories?: string[];
  pricePhp: number;
  samplePrice?: boolean;
  sizes: string[];
  colors: ColorVariant[];
  isNew: boolean;
}

export interface CartLine {
  userId: string;
  productId: string;
  color: string;
  size: string;
  qty: number;
}

export interface ShopCategory {
  id: string;
  name: string;
  imageUrl: string;
}

export interface ShopFront {
  promo: string;
  headline: string;
  subline: string;
  heroUrl: string;
  categories: ShopCategory[];
}

export function swatchHex(name: string): string {
  return COLOR_PRESETS.find((item) => item.name === name)?.hex ?? '#5C6654';
}

export function inkFor(hex: string): string {
  const raw = hex.replace('#', '');
  const r = Number.parseInt(raw.slice(0, 2), 16);
  const g = Number.parseInt(raw.slice(2, 4), 16);
  const b = Number.parseInt(raw.slice(4, 6), 16);
  if ([r, g, b].some((part) => Number.isNaN(part))) return '#141414';
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.72 ? '#141414' : '#F7FBF2';
}

export function stockFor(product: ShopProduct, color: string, size: string): number {
  const variant = product.colors.find((item) => item.name === color);
  return variant?.stock[size] ?? 0;
}

export function imageFor(product: ShopProduct, color: string): string | null {
  return product.colors.find((item) => item.name === color)?.imageUrl ?? null;
}

export function addCartLine(
  lines: CartLine[],
  product: ShopProduct,
  input: { userId: string; productId: string; color: string; size: string; qty?: number },
): { ok: true; lines: CartLine[] } | { ok: false; error: string } {
  const qty = input.qty ?? 1;
  if (qty < 1) return { ok: false, error: 'Choose at least one.' };
  const have = stockFor(product, input.color, input.size);
  const existing = lines.find(
    (line) => line.userId === input.userId && line.productId === input.productId && line.color === input.color && line.size === input.size,
  );
  const nextQty = (existing?.qty ?? 0) + qty;
  if (nextQty > have) {
    return { ok: false, error: have === 0 ? `No ${input.color} in ${input.size} left.` : `Only ${have} left in ${input.color}, ${input.size}.` };
  }
  if (existing) {
    return { ok: true, lines: lines.map((line) => (line === existing ? { ...line, qty: nextQty } : line)) };
  }
  return { ok: true, lines: [...lines, { userId: input.userId, productId: input.productId, color: input.color, size: input.size, qty }] };
}

export function fulfillCart(
  products: ShopProduct[],
  lines: CartLine[],
):
  | { ok: true; products: ShopProduct[]; lines: { productId: string; name: string; color: string; size: string; qty: number; pricePhp: number }[] }
  | { ok: false; error: string } {
  const next = products.map((product) => ({
    ...product,
    colors: product.colors.map((color) => ({ ...color, stock: { ...color.stock } })),
  }));
  const orderLines: { productId: string; name: string; color: string; size: string; qty: number; pricePhp: number }[] = [];
  for (const line of lines) {
    const product = next.find((item) => item.id === line.productId);
    if (!product) return { ok: false, error: 'A product in the cart is gone.' };
    const variant = product.colors.find((color) => color.name === line.color);
    const have = variant?.stock[line.size] ?? 0;
    if (!variant || have < line.qty) return { ok: false, error: `Only ${have} left in ${line.color}, ${line.size}.` };
    variant.stock[line.size] = have - line.qty;
    orderLines.push({ productId: product.id, name: product.name, color: line.color, size: line.size, qty: line.qty, pricePhp: product.pricePhp });
  }
  return { ok: true, products: next, lines: orderLines };
}

function painted(name: string, sizes: string[], count: number, imageUrl: string | null): ColorVariant {
  return {
    name,
    hex: name === 'Steel' ? '#C5C9CE' : swatchHex(name),
    imageUrl,
    stock: Object.fromEntries(sizes.map((size) => [size, count])),
  };
}

function openColors(sizes: string[]): ColorVariant[] {
  return [painted('White', sizes, 4, null), painted('Charcoal', sizes, 3, null), painted('Forest green', sizes, 2, null)];
}

const apparel = ['S', 'M', 'L', 'XL'];
const one = ['One size'];

export function seedProducts(): ShopProduct[] {
  return [
    { id: 'prod-tee', type: 'T-shirt', name: 'MOVA Performance Tee', category: 'Running', categories: ['Running', 'Training'], pricePhp: 899, samplePrice: true, sizes: apparel, isNew: true, colors: [painted('Black', apparel, 8, 'shop:product-tshirt.png'), ...openColors(apparel)] },
    { id: 'prod-bra', type: 'Sports bra / Tank', name: 'MOVA Sports Bra', category: 'Training', pricePhp: 799, samplePrice: true, sizes: apparel, isNew: true, colors: [painted('Black', apparel, 6, 'shop:product-sports-bra.png'), ...openColors(apparel)] },
    { id: 'prod-shorts', type: 'Shorts', name: 'MOVA Run Shorts', category: 'Running', pricePhp: 749, samplePrice: true, sizes: apparel, isNew: true, colors: [painted('Black', apparel, 8, 'shop:product-shorts.png'), ...openColors(apparel)] },
    { id: 'prod-cap', type: 'Cap', name: 'MOVA Perforated Cap', category: 'Accessories', pricePhp: 499, samplePrice: true, sizes: one, isNew: true, colors: [painted('Black', one, 10, 'shop:product-cap.png'), ...openColors(one)] },
    { id: 'prod-bag', type: 'Bag', name: 'MOVA Trail Backpack', category: 'Outdoor', pricePhp: 1899, samplePrice: true, sizes: one, isNew: true, colors: [painted('Black', one, 4, 'shop:product-backpack.png'), ...openColors(one)] },
    { id: 'prod-bottle', type: 'Tumbler', name: 'MOVA Steel Bottle', category: 'Accessories', pricePhp: 650, samplePrice: true, sizes: one, isNew: true, colors: [painted('Steel', one, 8, 'shop:product-bottle.png'), painted('Black', one, 4, null), painted('White', one, 4, null)] },
    { id: 'prod-paddle', type: 'Paddle', name: 'MOVA Pickleball Paddle + Ball', category: 'Racket Sports', pricePhp: 2199, samplePrice: true, sizes: one, isNew: true, colors: [painted('Black', one, 5, 'shop:product-paddle-ball.png'), ...openColors(one)] },
    { id: 'prod-shoes', type: 'Other', name: 'MOVA Runner Shoes', category: 'Running', pricePhp: 2499, samplePrice: true, sizes: ['7', '8', '9', '10'], isNew: true, colors: [painted('Black', ['7', '8', '9', '10'], 4, 'shop:product-shoes.png'), ...openColors(['7', '8', '9', '10'])] },
    { id: 'prod-socks', type: 'Socks', name: 'MOVA Crew Socks', category: 'Accessories', pricePhp: 299, samplePrice: true, sizes: one, isNew: true, colors: [painted('Black', one, 12, 'shop:product-socks.png'), ...openColors(one)] },
  ];
}

export function defaultShop(): ShopFront {
  return {
    promo: 'Free shipping in Davao & Tagum over ₱1,500',
    headline: 'MOVE FURTHER TOGETHER',
    subline: 'Performance apparel and gear for every move, every sport, and every kind of adventure.',
    heroUrl: 'sample:shop-hero',
    categories: [
      { id: 'running', name: 'Running', imageUrl: 'sample:run' },
      { id: 'training', name: 'Training', imageUrl: 'sample:shop-train' },
      { id: 'outdoor', name: 'Outdoor', imageUrl: 'sample:hike' },
      { id: 'racket', name: 'Racket Sports', imageUrl: 'sample:court' },
      { id: 'cycling', name: 'Cycling', imageUrl: 'sample:shop-ride' },
      { id: 'accessories', name: 'Accessories', imageUrl: 'sample:shop-gear' },
    ],
  };
}
