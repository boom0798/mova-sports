import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { cropRect, type CropInput } from '../../src/domain/crop';
import { useApp } from '../../src/state/AppContext';
import { Button, Field, Screen } from '../../src/ui/components';
import { CROP_SHAPES, CropEditor } from '../../src/ui/cropEditor';
import { assetUri } from '../../src/ui/images';
import { colors, text, heading } from '../../src/ui/theme';

type Kind = 'avatar' | 'cover' | 'event' | 'community' | 'gallery' | 'venue' | 'product' | 'shop-hero' | 'shop-category';

const TITLES: Record<Kind, string> = {
  avatar: 'Profile photo',
  cover: 'Cover photo',
  event: 'Event cover',
  community: 'Group banner',
  venue: 'Court photo',
  product: 'Product photo',
  'shop-hero': 'Shop hero',
  'shop-category': 'Category photo',
  gallery: 'Gallery photo',
};

function startShape(kind: Kind): string {
  if (kind === 'avatar' || kind === 'product') return '1';
  if (kind === 'cover' || kind === 'community') return '2.5';
  if (kind === 'shop-category') return '0.8';
  return '1.7778';
}

export default function MediaEditor() {
  const params = useLocalSearchParams<{ kind?: string; id?: string; color?: string }>();
  const kind = (params.kind ?? 'avatar') as Kind;
  const targetId = params.id ?? '';
  const { api, user, refresh } = useApp();
  const [url, setUrl] = useState<string | null>(kind === 'cover' ? user?.coverUrl ?? null : kind === 'avatar' ? user?.avatarUrl ?? null : null);
  const [picked, setPicked] = useState(false);
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  const [shape, setShape] = useState(startShape(kind));
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [moved, setMoved] = useState(false);
  const [caption, setCaption] = useState('Session photo');
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (kind === 'cover') setUrl(user?.coverUrl ?? null);
    if (kind === 'avatar') setUrl(user?.avatarUrl ?? null);
    if (kind === 'event' && targetId) void api.getEvent(targetId).then((event) => setUrl(event?.coverUrl ?? null));
    if (kind === 'community' && targetId) void api.getCommunity(targetId).then((community) => setUrl(community?.bannerUrl ?? null));
    if (kind === 'venue' && targetId) void api.listVenues().then((list) => setUrl(list.find((item) => item.id === targetId)?.coverUrl || null));
    if (kind === 'product' && targetId) {
      void api.listProducts().then((list) => {
        const product = list.find((item) => item.id === targetId);
        const variant = product?.colors.find((item) => item.name === params.color) ?? product?.colors[0];
        setUrl(variant?.imageUrl ?? null);
      });
    }
    if (kind === 'shop-hero') void api.getShop().then((shop) => setUrl(shop.heroUrl));
    if (kind === 'shop-category' && targetId) void api.getShop().then((shop) => setUrl(shop.categories.find((item) => item.id === targetId)?.imageUrl ?? null));
  }, [api, kind, targetId, params.color, user?.avatarUrl, user?.coverUrl]);

  const source = useMemo(() => (url ? assetUri(url) : null), [url]);
  const aspect = kind === 'avatar' ? 1 : Number(shape);
  const input: CropInput | null = size
    ? { imageWidth: size.width, imageHeight: size.height, aspect, zoom, offsetX: offset.x, offsetY: offset.y }
    : null;

  function reset() {
    setZoom(1);
    setOffset({ x: 0, y: 0 });
    setMoved(false);
  }

  async function pick(from: 'library' | 'camera') {
    setMessage(null);
    if (Platform.OS === 'web') {
      const field = document.createElement('input');
      field.type = 'file';
      field.accept = 'image/*';
      field.setAttribute('aria-label', 'Choose a photo');
      field.onchange = () => {
        const file = field.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
          setUrl(String(reader.result ?? ''));
          setPicked(true);
          reset();
        };
        reader.readAsDataURL(file);
      };
      field.click();
      return;
    }
    const ImagePicker = await import('expo-image-picker');
    const permission = from === 'camera' ? await ImagePicker.requestCameraPermissionsAsync() : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      setMessage('Photo access is off. Turn it on in your phone settings to choose a photo.');
      return;
    }
    const result =
      from === 'camera'
        ? await ImagePicker.launchCameraAsync({ quality: 0.8 })
        : await ImagePicker.launchImageLibraryAsync({ quality: 0.8, mediaTypes: ['images'] });
    const asset = result.canceled ? null : result.assets[0];
    if (!asset?.uri) return;
    setUrl(asset.uri);
    setPicked(true);
    reset();
  }

  async function cropped(): Promise<string | null> {
    if (!url || !source || !input) return url;
    if (!picked && !moved) return url;
    const rect = cropRect(input);
    const outWidth = Math.round(Math.min(rect.width, kind === 'avatar' ? 640 : 1400));
    const outHeight = Math.round(outWidth / aspect);
    if (Platform.OS === 'web') return drawCrop(source, rect, outWidth, outHeight);
    const Manipulator = await import('expo-image-manipulator');
    const result = await Manipulator.manipulateAsync(
      source,
      [
        { crop: { originX: Math.round(rect.x), originY: Math.round(rect.y), width: Math.floor(rect.width), height: Math.floor(rect.height) } },
        { resize: { width: outWidth } },
      ],
      { compress: 0.85, format: Manipulator.SaveFormat.JPEG, base64: true },
    );
    return result.base64 ? `data:image/jpeg;base64,${result.base64}` : result.uri;
  }

  async function save(remove: boolean) {
    setBusy(true);
    setMessage(null);
    try {
      const next = remove ? null : await cropped();
      if (kind === 'avatar') await api.updateProfile({ avatarUrl: next });
      else if (kind === 'cover') await api.updateProfile({ coverUrl: next });
      else if (kind === 'event') await api.setEventCover(targetId, next);
      else if (kind === 'community') await api.setCommunityBanner(targetId, next);
      else if (kind === 'venue') await api.setVenueCover(targetId, next);
      else if (kind === 'product' && next) await api.setProductImage(targetId, next, params.color);
      else if (kind === 'shop-hero') await api.saveShop({ heroUrl: next ?? 'sample:shop-hero' });
      else if (kind === 'shop-category' && next) await api.setCategoryImage(targetId, next);
      else if (next) await api.addGalleryItem({ eventId: targetId || null, url: next, caption, category: 'Session' });
      else throw new Error('Choose a photo first.');
      await refresh();
      router.back();
    } catch (reason) {
      setMessage(reason instanceof Error ? reason.message : 'Could not save that photo.');
    } finally {
      setBusy(false);
    }
  }

  const round = kind === 'avatar';
  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>{TITLES[kind]}</Text>
        <Text style={styles.lead}>
          {kind === 'cover'
            ? 'Add or change your profile cover. Choose a photo, drag and zoom the frame, then save. You can also remove the cover.'
            : 'Choose a photo, then drag it and zoom until the frame shows the part you want. What you see in the frame is what gets saved.'}
        </Text>
        <View style={styles.row}>
          <Button label={url ? 'Choose another photo' : 'Choose a photo'} onPress={() => void pick('library')} />
          {Platform.OS === 'web' ? null : <Button label="Camera" tone="ghost" onPress={() => void pick('camera')} />}
        </View>

        <CropEditor
          source={source}
          aspect={aspect}
          zoom={zoom}
          offset={offset}
          round={round}
          maxFrameWidth={round ? 280 : undefined}
          shape={shape}
          shapes={round ? undefined : CROP_SHAPES}
          onOffset={setOffset}
          onZoom={setZoom}
          onShape={(next) => {
            setShape(next);
            setMoved(true);
          }}
          onSize={setSize}
          onMoved={() => setMoved(true)}
        />

        {kind === 'gallery' ? <Field label="Caption" value={caption} onChangeText={setCaption} /> : null}
        {message ? <Text accessibilityRole="alert" style={styles.message}>{message}</Text> : null}
        <Button label={busy ? 'Saving…' : 'Save photo'} disabled={busy || !url || !size} onPress={() => void save(false)} />
        {kind === 'gallery' || !url ? null : <Button label="Remove photo" tone="danger" disabled={busy} onPress={() => void save(true)} />}
      </ScrollView>
    </Screen>
  );
}

async function drawCrop(source: string, rect: { x: number; y: number; width: number; height: number }, outWidth: number, outHeight: number): Promise<string> {
  const image = document.createElement('img');
  image.crossOrigin = 'anonymous';
  await new Promise<void>((resolve, reject) => {
    image.onload = () => resolve();
    image.onerror = () => reject(new Error('Could not read that photo for cropping.'));
    image.src = source;
  });
  const canvas = document.createElement('canvas');
  canvas.width = outWidth;
  canvas.height = outHeight;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('This browser cannot crop photos.');
  context.drawImage(image, rect.x, rect.y, rect.width, rect.height, 0, 0, outWidth, outHeight);
  return canvas.toDataURL('image/jpeg', 0.86);
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 12, paddingBottom: 40 },
  title: { ...heading(32) },
  lead: { ...text(14, '500', colors.muted), lineHeight: 20 },
  row: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  message: { ...text(14, '600', colors.danger) },
});
