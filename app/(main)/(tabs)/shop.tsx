import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { formatPrice } from '../../../src/domain/meetups';
import { imageFor, inkFor, type ShopProduct } from '../../../src/domain/shop';
import { useApp } from '../../../src/state/AppContext';
import { useQuery } from '../../../src/state/useQuery';
import { Button, Field, QueryStatus, Screen } from '../../../src/ui/components';
import { RemoteImage } from '../../../src/ui/meetups';
import { colors, shopDisplay, text } from '../../../src/ui/theme';
import { paidOnly } from '../../../src/ui/paidOnly';

function Shop() {
  const { api, user, epoch } = useApp();
  const shop = useQuery(() => api.getShop(), [epoch, user?.id]);
  const products = useQuery(() => api.listProducts(), [epoch, user?.id]);
  const front = shop.data;
  const [category, setCategory] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);
  const [editing, setEditing] = useState(false);
  const [promo, setPromo] = useState('');
  const [headline, setHeadline] = useState('');
  const [subline, setSubline] = useState('');
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!front) return;
    setPromo(front.promo);
    setHeadline(front.headline);
    setSubline(front.subline);
  }, [front?.promo, front?.headline, front?.subline]);

  const shown = (products.data ?? []).filter((product) => {
    if (category) {
      const groups = product.categories?.length ? product.categories : [product.category];
      if (!groups.includes(category)) return false;
    }
    if (!category && !showAll && !product.isNew) return false;
    return true;
  });

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.promo}>{front?.promo ?? 'Free shipping in Davao & Tagum over ₱1,500'}</Text>
        <View style={styles.hero}>
          <RemoteImage url={front?.heroUrl || 'sample:shop-hero'} style={styles.heroImage} label="Shop hero" />
          <View style={styles.heroShade} />
          <View style={styles.heroCopy}>
            <View style={styles.brandRow}>
              <Text style={styles.brand}>MOVA ACTIVEWEAR</Text>
            </View>
            <Headline value={front?.headline ?? 'MOVE FURTHER TOGETHER'} />
            <Text style={styles.subline}>{front?.subline}</Text>
            <Button label="Shop now" tone="lime" onPress={() => { setCategory(null); setShowAll(false); }} />
          </View>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.categories}>
          {(front?.categories ?? []).map((item) => {
            const on = category === item.name;
            return (
              <Pressable
                key={item.id}
                accessibilityRole="button"
                accessibilityLabel={`${item.name} shop`}
                accessibilityState={{ selected: on }}
                onPress={() => {
                  setShowAll(false);
                  setCategory((current) => (current === item.name ? null : item.name));
                }}
                style={[styles.tile, on && styles.tileOn]}
              >
                <RemoteImage url={item.imageUrl} style={styles.tileImage} label={item.name} />
                <View style={styles.tileShade} />
                <Text style={styles.tileName}>{item.name.toUpperCase()}</Text>
                <Text style={styles.tileShop}>Shop</Text>
              </Pressable>
            );
          })}
        </ScrollView>
        <View style={styles.sectionHead}>
          <View>
            <Text style={styles.kicker}>{category ? category.toUpperCase() : 'NEW ARRIVALS'}</Text>
            <Text style={styles.section}>LATEST GEAR & APPAREL</Text>
          </View>
          <Text accessibilityRole="button" style={styles.viewAll} onPress={() => { setCategory(null); setShowAll(true); }}>
            View all
          </Text>
        </View>
        <QueryStatus queries={[shop, products]} label="Loading the shop" />
        {products.data && !products.error && shown.length === 0 ? <Text style={styles.empty}>Nothing in this category yet.</Text> : null}
        <View style={styles.grid}>
          {shown.map((product) => (
            <ProductCard key={product.id} product={product} onOpen={(id, color) => router.push(`/(main)/product/${id}?color=${encodeURIComponent(color)}`)} />
          ))}
        </View>
        {user?.isSteward ? (
          <View style={styles.admin}>
            <Button label="Add product" onPress={() => router.push('/(main)/product/new')} />
            <Button label={editing ? 'Close editor' : 'Edit storefront'} tone="ghost" onPress={() => setEditing((value) => !value)} />
            {editing ? (
              <>
                <Field label="Promo bar" value={promo} onChangeText={setPromo} />
                <Field label="Headline" value={headline} onChangeText={setHeadline} />
                <Field label="Subline" value={subline} onChangeText={setSubline} />
                <Button
                  label="Save text"
                  onPress={() => {
                    void api.saveShop({ promo, headline, subline }).then(() => setMessage('Storefront saved.')).catch((error: unknown) => setMessage(error instanceof Error ? error.message : 'Could not save.'));
                  }}
                />
                <Button label="Hero photo" tone="ghost" onPress={() => router.push('/(main)/media?kind=shop-hero')} />
                {(front?.categories ?? []).map((item) => (
                  <Button key={item.id} label={`${item.name} photo`} tone="ghost" onPress={() => router.push(`/(main)/media?kind=shop-category&id=${item.id}`)} />
                ))}
              </>
            ) : null}
            {message ? <Text style={styles.empty}>{message}</Text> : null}
          </View>
        ) : null}
      </ScrollView>
    </Screen>
  );
}

function Headline({ value }: { value: string }) {
  const parts = value.trim().split(/\s+/);
  const last = parts.pop() ?? '';
  return (
    <Text style={styles.headline}>
      {parts.join(' ')}
      {parts.length ? ' ' : ''}
      <Text style={styles.headlineLime}>{last}</Text>
    </Text>
  );
}

function ProductCard({ product, onOpen }: { product: ShopProduct; onOpen: (id: string, color: string) => void }) {
  const [color, setColor] = useState(product.colors[0]?.name ?? 'Black');
  const variant = product.colors.find((item) => item.name === color) ?? product.colors[0];
  const hex = variant?.hex ?? colors.lime;
  const photo = imageFor(product, color);
  return (
    <View style={styles.card}>
      <Pressable accessibilityRole="button" accessibilityLabel={product.name} onPress={() => onOpen(product.id, color)}>
        <View style={[styles.photo, { backgroundColor: photo ? colors.photoBg : hex }]}>
          {photo ? <RemoteImage url={photo} style={styles.photoImage} resizeMode="contain" label={`${product.name} ${color}`} /> : <Text style={[styles.photoLabel, { color: inkFor(hex) }]}>{product.type}</Text>}
          {product.isNew ? <Text style={styles.badge}>NEW</Text> : null}
        </View>
        <Text style={styles.name}>{product.name}</Text>
        <Text style={styles.price}>{product.samplePrice ? `Sample ${formatPrice(product.pricePhp)}` : formatPrice(product.pricePhp)}</Text>
      </Pressable>
      <View style={styles.swatches}>
        {product.colors.map((item) => (
          <Pressable
            key={item.name}
            accessibilityRole="button"
            accessibilityLabel={item.name}
            accessibilityState={{ selected: item.name === color }}
            onPress={() => setColor(item.name)}
            style={[styles.swatch, { backgroundColor: item.hex }, item.name === color && styles.swatchOn]}
          />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { paddingBottom: 120 },
  promo: { ...text(12, '700', colors.primaryInk), backgroundColor: colors.primary, textAlign: 'center', paddingVertical: 8, paddingHorizontal: 12 },
  hero: { height: 360, backgroundColor: colors.panel, justifyContent: 'flex-end', overflow: 'hidden' },
  heroImage: { ...StyleSheet.absoluteFillObject, width: '100%', height: '100%' },
  heroShade: { ...StyleSheet.absoluteFillObject, backgroundColor: colors.scrim },
  heroCopy: { padding: 16, gap: 8 },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  brand: { ...text(12, '700', colors.onDark), letterSpacing: 1.4 },
  headline: { fontFamily: shopDisplay, fontStyle: 'italic', fontWeight: '800', fontSize: 40, lineHeight: 40, color: colors.onDark },
  headlineLime: { color: colors.primary },
  subline: { ...text(14, '500', colors.onDark), lineHeight: 20 },
  categories: { paddingHorizontal: 12, paddingVertical: 14, gap: 10 },
  tile: { width: 148, height: 168, borderRadius: 16, overflow: 'hidden', backgroundColor: colors.panel, justifyContent: 'flex-end', padding: 10 },
  tileOn: { borderWidth: 2, borderColor: colors.brand },
  tileImage: { ...StyleSheet.absoluteFillObject, width: '100%', height: '100%' },
  tileShade: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.35)' },
  tileName: { ...text(13, '800', colors.onDark) },
  tileShop: { ...text(12, '700', colors.primary) },
  sectionHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', paddingHorizontal: 16, paddingBottom: 8 },
  kicker: { ...text(12, '700', colors.muted), letterSpacing: 0.6 },
  section: { fontFamily: shopDisplay, fontStyle: 'italic', fontWeight: '800', fontSize: 26, color: colors.text },
  viewAll: { ...text(13, '700', colors.text) },
  empty: { ...text(14, '500', colors.muted), paddingHorizontal: 16 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 10, gap: 10 },
  card: { width: '47%', backgroundColor: colors.bgRaised, borderRadius: 16, padding: 8, gap: 4 },
  photo: { height: 168, borderRadius: 12, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', backgroundColor: colors.photoBg },
  photoImage: { width: '100%', height: '100%' },
  photoLabel: { ...text(13, '700'), textAlign: 'center', paddingHorizontal: 8 },
  badge: { position: 'absolute', top: 8, left: 8, backgroundColor: colors.lime, color: colors.limeInk, ...text(12, '800', colors.limeInk), paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4, overflow: 'hidden' },
  name: { ...text(14, '700') },
  price: { ...text(13, '600', colors.muted) },
  swatches: { flexDirection: 'row', gap: 6, paddingTop: 4, paddingBottom: 4 },
  swatch: { width: 16, height: 16, borderRadius: 8, borderWidth: 1, borderColor: colors.field },
  swatchOn: { borderColor: colors.text, borderWidth: 2 },
  admin: { padding: 16, gap: 8 },
});

export default paidOnly(Shop);
