export interface Product {
  slug: string;
  name: string;
  category: 'Apparel' | 'Equipment';
  pricePhp: number;
  sizes: string[];
  note: string;
}

export const products: Product[] = [
  { slug: 'tee-white', name: 'MOVA tee, white', category: 'Apparel', pricePhp: 799, sizes: ['S', 'M', 'L', 'XL'], note: 'Mockup' },
  { slug: 'tee-charcoal', name: 'MOVA tee, charcoal', category: 'Apparel', pricePhp: 799, sizes: ['S', 'M', 'L', 'XL'], note: 'Mockup' },
  { slug: 'singlet', name: 'Dri-fit running singlet', category: 'Apparel', pricePhp: 899, sizes: ['S', 'M', 'L', 'XL'], note: 'Mockup' },
  { slug: 'hoodie', name: 'MOVA hoodie', category: 'Apparel', pricePhp: 1499, sizes: ['S', 'M', 'L', 'XL'], note: 'Mockup' },
  { slug: 'cap', name: 'MOVA cap', category: 'Apparel', pricePhp: 499, sizes: ['One size'], note: 'Mockup' },
  { slug: 'shorts', name: 'Running shorts', category: 'Apparel', pricePhp: 699, sizes: ['S', 'M', 'L'], note: 'Mockup' },
  { slug: 'socks', name: 'MOVA socks', category: 'Apparel', pricePhp: 299, sizes: ['S', 'M', 'L'], note: 'Mockup' },
  { slug: 'tank', name: "Women's tank", category: 'Apparel', pricePhp: 749, sizes: ['XS', 'S', 'M', 'L'], note: 'Mockup' },
  { slug: 'jersey', name: 'Basketball jersey', category: 'Apparel', pricePhp: 999, sizes: ['S', 'M', 'L', 'XL'], note: 'Mockup' },
  { slug: 'paddle', name: 'Pickleball paddle', category: 'Equipment', pricePhp: 1899, sizes: ['One size'], note: 'Mockup' },
  { slug: 'balls', name: 'Pickleball balls', category: 'Equipment', pricePhp: 399, sizes: ['3-pack'], note: 'Mockup' },
  { slug: 'bottle', name: 'Water bottle', category: 'Equipment', pricePhp: 449, sizes: ['600 ml'], note: 'Mockup' },
  { slug: 'duffel', name: 'Gym duffel', category: 'Equipment', pricePhp: 1299, sizes: ['One size'], note: 'Mockup' },
  { slug: 'towel', name: 'Court towel', category: 'Equipment', pricePhp: 349, sizes: ['One size'], note: 'Mockup' },
  { slug: 'headband', name: 'Headband', category: 'Equipment', pricePhp: 249, sizes: ['One size'], note: 'Mockup' },
  { slug: 'wristband', name: 'Wristband', category: 'Equipment', pricePhp: 199, sizes: ['One size'], note: 'Mockup' },
  { slug: 'jumprope', name: 'Jump rope', category: 'Equipment', pricePhp: 399, sizes: ['One size'], note: 'Mockup' },
  { slug: 'mat', name: 'Yoga and Zumba mat', category: 'Equipment', pricePhp: 899, sizes: ['One size'], note: 'Mockup' },
];
