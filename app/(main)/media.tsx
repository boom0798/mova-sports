import { router, useLocalSearchParams } from 'expo-router';
import { createElement, useEffect, useMemo, useRef, useState } from 'react';
import { Image, PanResponder, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { MAX_ZOOM, MIN_ZOOM, clampZoom, cropRect, panBy, previewLayout, type CropInput } from '../../src/domain/crop';
import { useApp } from '../../src/state/AppContext';
import { Button, Field, Screen, Select } from '../../src/ui/components';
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

const SHAPES = [
  { value: '1', label: 'Square' },
  { value: '1.7778', label: 'Wide (16:9)' },
  { value: '2.5', label: 'Banner (5:2)' },
  { value: '0.8', label: 'Tall (4:5)' },
];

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
  const [frameWidth, setFrameWidth] = useState(0);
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
  useEffect(() => {
    setSize(null);
    if (!source) return;
    let live = true;
    Image.getSize(
      source,
      (width, height) => {
        if (live) setSize({ width, height });
      },
      () => {
        if (live) setMessage('That photo could not be opened. Choose another one.');
      },
    );
    return () => {
      live = false;
    };
  }, [source]);

  const aspect = kind === 'avatar' ? 1 : Number(shape);
  const input: CropInput | null = size
    ? { imageWidth: size.width, imageHeight: size.height, aspect, zoom, offsetX: offset.x, offsetY: offset.y }
    : null;
  const width = kind === 'avatar' ? Math.min(frameWidth, 280) : frameWidth;
  const layout = input && width > 0 ? previewLayout(input, width) : null;

  const live = useRef({ input, width, start: { x: 0, y: 0 } });
  live.current.input = input;
  live.current.width = width;
  const responder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: () => {
          const now = live.current.input;
          live.current.start = { x: now?.offsetX ?? 0, y: now?.offsetY ?? 0 };
        },
        onPanResponderMove: (_event, gesture) => {
          const now = live.current.input;
          if (!now || live.current.width <= 0) return;
          const next = panBy({ ...now, offsetX: live.current.start.x, offsetY: live.current.start.y }, gesture.dx, gesture.dy, live.current.width);
          setOffset({ x: next.offsetX, y: next.offsetY });
          setMoved(true);
        },
      }),
    [],
  );

  function reset() {
    setZoom(1);
    setOffset({ x: 0, y: 0 });
    setMoved(false);
  }

  function changeZoom(next: number) {
    setZoom(clampZoom(next));
    setMoved(true);
  }

  function nudge(dx: number, dy: number) {
    if (!input || width <= 0) return;
    const next = panBy(input, dx, dy, width);
    setOffset({ x: next.offsetX, y: next.offsetY });
    setMoved(true);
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

        <View style={styles.measure} onLayout={(event) => setFrameWidth(event.nativeEvent.layout.width)}>
          {width > 0 ? (
            <View
              {...responder.panHandlers}
              accessibilityLabel="Crop frame. Drag the photo to choose what is kept."
              style={[
                styles.frame,
                { width, height: width / aspect, borderRadius: round ? width / 2 : 18 },
                Platform.OS === 'web' ? ({ cursor: 'grab', touchAction: 'none', userSelect: 'none' } as object) : null,
              ]}
            >
              {source && layout ? (
                <Image
                  source={{ uri: source }}
                  accessibilityLabel="Photo being cropped"
                  style={[styles.image, layout, Platform.OS === 'web' ? ({ pointerEvents: 'none' } as object) : null]}
                />
              ) : (
                <Text style={styles.placeholder}>{url ? 'Opening photo…' : 'No photo yet'}</Text>
              )}
            </View>
          ) : null}
        </View>

        {source && input ? (
          <View style={styles.tools}>
            <Text style={styles.label}>Zoom</Text>
            <View style={styles.zoomRow}>
              <Button label="−" tone="ghost" accessibilityLabel="Zoom out" disabled={zoom <= MIN_ZOOM} onPress={() => changeZoom(zoom - 0.25)} />
              {Platform.OS === 'web' ? (
                <View style={styles.slider}>
                  {createElement('input', {
                    type: 'range',
                    min: MIN_ZOOM,
                    max: MAX_ZOOM,
                    step: 0.01,
                    value: zoom,
                    'aria-label': 'Zoom',
                    onChange: (event: { target: { value: string } }) => changeZoom(Number(event.target.value)),
                    style: { width: '100%', accentColor: colors.primary },
                  })}
                </View>
              ) : (
                <Text style={styles.zoomValue}>{zoom.toFixed(2)}×</Text>
              )}
              <Button label="+" tone="ghost" accessibilityLabel="Zoom in" disabled={zoom >= MAX_ZOOM} onPress={() => changeZoom(zoom + 0.25)} />
            </View>
            <Text style={styles.label}>Position (or drag the photo)</Text>
            <View style={styles.row}>
              <Button label="Left" tone="ghost" accessibilityLabel="Move photo left" onPress={() => nudge(-24, 0)} />
              <Button label="Right" tone="ghost" accessibilityLabel="Move photo right" onPress={() => nudge(24, 0)} />
              <Button label="Up" tone="ghost" accessibilityLabel="Move photo up" onPress={() => nudge(0, -24)} />
              <Button label="Down" tone="ghost" accessibilityLabel="Move photo down" onPress={() => nudge(0, 24)} />
              <Button label="Reset" tone="soft" onPress={reset} />
            </View>
            {round ? null : (
              <Select
                label="Shape"
                value={shape}
                options={SHAPES}
                onValue={(next) => {
                  setShape(next);
                  setMoved(true);
                }}
              />
            )}
          </View>
        ) : null}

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
  measure: { width: '100%', alignItems: 'center' },
  frame: { overflow: 'hidden', backgroundColor: colors.bgSunken, borderWidth: 1, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' },
  image: { position: 'absolute' },
  placeholder: { ...text(14, '600', colors.muted) },
  tools: { gap: 8 },
  label: { ...text(13, '600', colors.muted) },
  zoomRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  slider: { flex: 1 },
  zoomValue: { ...text(15, '700'), flex: 1, textAlign: 'center' },
  message: { ...text(14, '600', colors.danger) },
});
