import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { formatPrice } from '../../../src/domain/meetups';
import { COLOR_PRESETS, SHOP_CATEGORIES, imageFor, inkFor, stockFor, swatchHex, type ColorVariant } from '../../../src/domain/shop';
import { useApp } from '../../../src/state/AppContext';
import { useQuery } from '../../../src/state/useQuery';
import { Button, Field, Screen, Select } from '../../../src/ui/components';
import { RemoteImage } from '../../../src/ui/meetups';
import { colors, colors as theme, shopDisplay, text } from '../../../src/ui/theme';
import { paidOnly } from '../../../src/ui/paidOnly';

const TYPES = ['T-shirt', 'Cap', 'Hoodie', 'Singlet', 'Shorts', 'Socks', 'Sports bra / Tank', 'Jersey', 'Paddle', 'Balls', 'Tumbler', 'Bag', 'Towel', 'Headband', 'Jump rope', 'Mat', 'Other'];
const SIZE_OPTIONS = ['XS', 'S', 'M', 'L', 'XL', 'One size'];

function ProductScreen() {
  const params = useLocalSearchParams<{ slug: string; color?: string }>();
  const slug = params.slug;
  const creating = slug === 'new';
  const { api, user, epoch } = useApp();
  const products = useQuery(() => api.listProducts(), [epoch, slug]);
  const existing = (products.data ?? []).find((item) => item.id === slug);
  const admin = Boolean(user?.isSteward);
  const [type, setType] = useState('T-shirt');
  const [category, setCategory] = useState<string>(SHOP_CATEGORIES[1]);
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [isNew, setIsNew] = useState('yes');
  const [sizes, setSizes] = useState<string[]>(['M']);
  const [sizePick, setSizePick] = useState('M');
  const [colors, setColors] = useState<ColorVariant[]>([{ name: 'Black', hex: '#141414', imageUrl: null, stock: { M: 0 } }]);
  const [colorPick, setColorPick] = useState('Black');
  const [customColor, setCustomColor] = useState('');
  const [stockColor, setStockColor] = useState('Black');
  const [stockSize, setStockSize] = useState('M');
  const [stockQty, setStockQty] = useState('0');
  const [photoColor, setPhotoColor] = useState('Black');
  const [size, setSize] = useState('M');
  const [color, setColor] = useState(params.color ?? 'Black');
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!existing) return;
    setType(existing.type);
    setCategory(existing.category);
    setName(existing.name);
    setPrice(String(existing.pricePhp));
    setIsNew(existing.isNew ? 'yes' : 'no');
    setSizes(existing.sizes);
    setColors(existing.colors);
    setSize(existing.sizes[0] ?? 'M');
    setStockColor(existing.colors[0]?.name ?? 'Black');
    setPhotoColor(existing.colors[0]?.name ?? 'Black');
    const requested = params.color && existing.colors.some((item) => item.name === params.color) ? params.color : existing.colors[0]?.name;
    if (requested) setColor(requested);
  }, [existing?.id, params.color]);

  if (!creating && !existing && products.loading) return <Screen><Text style={styles.note}>Loading…</Text></Screen>;
  if (!creating && !existing) return <Screen><Text style={styles.note}>That product is not in the shop.</Text></Screen>;

  if (!admin && existing) {
    const variant = existing.colors.find((item) => item.name === color) ?? existing.colors[0];
    const hex = variant?.hex ?? theme.lime;
    const photo = imageFor(existing, variant?.name ?? color);
    const left = stockFor(existing, variant?.name ?? color, size);
    return (
      <Screen>
        <ScrollView contentContainerStyle={styles.content}>
          <View style={[styles.hero, { backgroundColor: hex }]}>
            {photo ? <RemoteImage url={photo} style={styles.heroImage} resizeMode="contain" label={`${existing.name} ${variant?.name}`} /> : <Text style={[styles.heroLabel, { color: inkFor(hex) }]}>{existing.type}</Text>}
            {existing.isNew ? <Text style={styles.badge}>NEW</Text> : null}
          </View>
          <Text style={styles.title}>{existing.name}</Text>
          <Text style={styles.price}>{existing.samplePrice ? `Sample ${formatPrice(existing.pricePhp)}` : formatPrice(existing.pricePhp)}</Text>
          <View style={styles.swatches}>
            {existing.colors.map((item) => (
              <Text
                key={item.name}
                accessibilityRole="button"
                accessibilityLabel={item.name}
                onPress={() => setColor(item.name)}
                style={[styles.swatch, { backgroundColor: item.hex }, item.name === variant?.name && styles.swatchOn]}
              >
                {' '}
              </Text>
            ))}
          </View>
          <Text style={styles.note}>{variant?.name}</Text>
          <Select label="Size" value={size} options={existing.sizes.map((item) => ({ value: item, label: item }))} onValue={setSize} />
          <Text style={styles.note}>{left} in this color and size</Text>
          <Button
            label={left > 0 ? 'Add to cart' : 'Out of stock'}
            disabled={left < 1}
            onPress={() => {
              void api.addToCart(existing.id, size, variant?.name ?? color)
                .then(() => router.push('/(main)/checkout?kind=merch&ref=cart'))
                .catch((error: unknown) => setMessage(error instanceof Error ? error.message : 'Could not add that.'));
            }}
          />
          {message ? <Text style={styles.note}>{message}</Text> : null}
        </ScrollView>
      </Screen>
    );
  }

  const summary = colors.map((item) => `${item.name} ${sizes.map((entry) => `${entry}:${item.stock[entry] ?? 0}`).join(' ')}`).join(' · ');
  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>{creating ? 'Add product' : 'Edit product'}</Text>
        <Select label="Product type" value={type} options={TYPES.map((item) => ({ value: item, label: item }))} onValue={setType} />
        <Select label="Category" value={category} options={SHOP_CATEGORIES.map((item) => ({ value: item, label: item }))} onValue={setCategory} />
        <Field label="Name" value={name} onChangeText={setName} />
        <Field label="Price (PHP)" keyboardType="number-pad" value={price} onChangeText={setPrice} />
        <Select label="New arrival" value={isNew} options={[{ value: 'yes', label: 'NEW' }, { value: 'no', label: 'No' }]} onValue={setIsNew} />
        <Select
          label="Add a size"
          value={sizePick}
          options={SIZE_OPTIONS.map((item) => ({ value: item, label: item }))}
          onValue={(next) => {
            setSizePick(next);
            setSizes((current) => (current.includes(next) ? current : [...current, next]));
            setStockSize(next);
          }}
        />
        <Text style={styles.note}>Sizes: {sizes.join(', ')}</Text>
        <Select
          label="Add a color"
          value={colorPick}
          options={[...COLOR_PRESETS.map((item) => ({ value: item.name, label: item.name })), { value: '__custom', label: 'Custom' }]}
          onValue={setColorPick}
        />
        {colorPick === '__custom' ? <Field label="Custom color name" value={customColor} onChangeText={setCustomColor} /> : null}
        <Button
          label="Add color"
          tone="ghost"
          onPress={() => {
            const nextName = colorPick === '__custom' ? customColor.trim() : colorPick;
            if (!nextName || colors.some((item) => item.name === nextName)) return;
            const next = { name: nextName, hex: swatchHex(nextName), imageUrl: null, stock: Object.fromEntries(sizes.map((entry) => [entry, 0])) };
            setColors((current) => [...current, next]);
            setStockColor(nextName);
            setPhotoColor(nextName);
          }}
        />
        <Text style={styles.note}>{summary}</Text>
        <Select label="Stock color" value={stockColor} options={colors.map((item) => ({ value: item.name, label: item.name }))} onValue={setStockColor} />
        <Select label="Stock size" value={stockSize} options={sizes.map((item) => ({ value: item, label: item }))} onValue={setStockSize} />
        <Field label="Stock" keyboardType="number-pad" value={stockQty} onChangeText={setStockQty} />
        <Button
          label="Set stock"
          tone="ghost"
          onPress={() => {
            setColors((current) => current.map((item) => (item.name === stockColor ? { ...item, stock: { ...item.stock, [stockSize]: Number(stockQty) || 0 } } : item)));
          }}
        />
        {existing ? (
          <>
            <Select label="Photo for" value={photoColor} options={colors.map((item) => ({ value: item.name, label: item.name }))} onValue={setPhotoColor} />
            <Button label="Upload color photo" tone="ghost" onPress={() => router.push(`/(main)/media?kind=product&id=${existing.id}&color=${encodeURIComponent(photoColor)}`)} />
          </>
        ) : (
          <Text style={styles.note}>Save the product, then add one photo per color.</Text>
        )}
        <Button
          label={creating ? 'Add product' : 'Save'}
          onPress={() => {
            void api.saveProduct({
              id: creating ? undefined : existing?.id,
              type,
              name: name || type,
              category,
              pricePhp: Number(price) || 0,
              sizes,
              colors,
              isNew: isNew === 'yes',
            }).then((saved) => router.replace(`/(main)/product/${saved.id}`)).catch((error: unknown) => setMessage(error instanceof Error ? error.message : 'Could not save.'));
          }}
        />
        {existing ? <Button label="Delete" tone="danger" onPress={() => void api.deleteProduct(existing.id).then(() => router.replace('/(main)/(tabs)/shop'))} /> : null}
        {message ? <Text style={styles.note}>{message}</Text> : null}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 10, paddingBottom: 48 },
  hero: { height: 280, borderRadius: 16, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', backgroundColor: colors.photoBg },
  heroImage: { width: '100%', height: '100%', backgroundColor: colors.photoBg },
  heroLabel: { ...text(18, '700'), textAlign: 'center' },
  badge: { position: 'absolute', top: 12, left: 12, backgroundColor: colors.lime, ...text(12, '800', colors.limeInk), paddingHorizontal: 8, paddingVertical: 3, borderRadius: 4, overflow: 'hidden' },
  title: { fontFamily: shopDisplay, fontStyle: 'italic', fontWeight: '800', fontSize: 32, color: colors.text },
  price: { ...text(20, '800') },
  note: { ...text(14, '500', colors.muted) },
  swatches: { flexDirection: 'row', gap: 8 },
  swatch: { width: 28, height: 28, borderRadius: 14, borderWidth: 1, borderColor: colors.field, overflow: 'hidden' },
  swatchOn: { borderColor: colors.text, borderWidth: 2 },
});

export default paidOnly(ProductScreen);
