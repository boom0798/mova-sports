import { describe, expect, it } from 'vitest';
import { addCartLine, fulfillCart, seedProducts, stockFor, type ShopProduct } from '../src/domain/shop';

const tee: ShopProduct = {
  id: 'prod-tee',
  type: 'T-shirt',
  name: 'MOVA Performance Tee',
  category: 'Running',
  pricePhp: 899,
  sizes: ['M'],
  isNew: true,
  colors: [
    { name: 'Black', hex: '#141414', imageUrl: 'shop:product-tshirt.png', stock: { M: 6 } },
    { name: 'Lime', hex: '#BEE639', imageUrl: null, stock: { M: 3 } },
  ],
};

describe('shop variants', () => {
  it('keeps stock per color and size, and keeps two colors as separate cart lines', () => {
    const catalog = seedProducts().find((item) => item.id === 'prod-tee');
    expect(catalog?.colors[0]?.imageUrl).toBe('shop:product-tshirt.png');
    expect(catalog?.samplePrice).toBe(true);
    expect(catalog?.colors.find((item) => item.name === 'White')?.imageUrl).toBeNull();
    expect(stockFor(tee, 'Lime', 'M')).toBe(3);
    expect(stockFor(tee, 'Black', 'M')).toBe(6);
    const first = addCartLine([], tee, { userId: 'maya', productId: tee.id, color: 'Lime', size: 'M' });
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    const again = addCartLine(first.lines, tee, { userId: 'maya', productId: tee.id, color: 'Lime', size: 'M' });
    expect(again.ok && again.lines).toMatchObject([{ color: 'Lime', size: 'M', qty: 2 }]);
    if (!again.ok) return;
    const other = addCartLine(again.lines, tee, { userId: 'maya', productId: tee.id, color: 'Black', size: 'M' });
    expect(other.ok && other.lines).toHaveLength(2);
  });

  it('refuses a color and size that is out of stock, and only decrements the chosen variant', () => {
    const over = addCartLine([], tee, { userId: 'maya', productId: tee.id, color: 'Lime', size: 'M', qty: 4 });
    expect(over.ok).toBe(false);
    const held = addCartLine([], tee, { userId: 'maya', productId: tee.id, color: 'Lime', size: 'M', qty: 2 });
    if (!held.ok) throw new Error('expected the line to fit');
    const before = stockFor(tee, 'Black', 'M');
    const sold = fulfillCart([tee], held.lines);
    expect(sold.ok).toBe(true);
    if (!sold.ok) return;
    const updated = sold.products[0];
    if (!updated) throw new Error('product missing');
    expect(stockFor(updated, 'Lime', 'M')).toBe(1);
    expect(stockFor(updated, 'Black', 'M')).toBe(before);
    expect(sold.lines[0]).toMatchObject({ color: 'Lime', size: 'M', qty: 2 });
    expect(stockFor(tee, 'Lime', 'M')).toBe(3);
  });
});
