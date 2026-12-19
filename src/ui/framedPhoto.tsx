import { useEffect, useState } from 'react';
import { Image, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { previewLayout, type CropInput } from '../domain/crop';
import { normalizeFraming, type PhotoFraming } from '../domain/framing';
import { assetUri, resolveImage } from './images';
import { RemoteImage } from './meetups';
import { colors } from './theme';

export function FramedPhoto({
  url,
  framing,
  style,
  label,
}: {
  url: string | null;
  framing?: PhotoFraming | null;
  style?: StyleProp<ViewStyle>;
  label: string;
}) {
  const chosen = normalizeFraming(framing);
  const source = resolveImage(url);
  const uri = url ? assetUri(url) : null;
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  const [frameWidth, setFrameWidth] = useState(0);

  useEffect(() => {
    setSize(null);
    if (!chosen || !uri) return;
    let live = true;
    Image.getSize(
      uri,
      (width, height) => {
        if (live) setSize({ width, height });
      },
      () => {
        if (live) setSize(null);
      },
    );
    return () => {
      live = false;
    };
  }, [chosen?.aspect, chosen?.zoom, chosen?.offsetX, chosen?.offsetY, uri]);

  if (!url || !source) {
    return <View style={[style, styles.fallback]} accessibilityLabel={label} />;
  }

  if (!chosen) {
    return <RemoteImage url={url} style={style as object} label={label} />;
  }

  const flat = (StyleSheet.flatten(style) ?? {}) as ViewStyle;
  const { height: _ignoredHeight, ...rest } = flat;
  const framedHeight = frameWidth > 0 ? frameWidth / chosen.aspect : undefined;
  const input: CropInput | null = size
    ? {
        imageWidth: size.width,
        imageHeight: size.height,
        aspect: chosen.aspect,
        zoom: chosen.zoom,
        offsetX: chosen.offsetX,
        offsetY: chosen.offsetY,
      }
    : null;
  const layout = input && frameWidth > 0 ? previewLayout(input, frameWidth) : null;

  return (
    <View
      accessibilityLabel={label}
      onLayout={(event) => setFrameWidth(event.nativeEvent.layout.width)}
      style={[
        rest,
        styles.frame,
        framedHeight ? { height: framedHeight } : { aspectRatio: chosen.aspect },
      ]}
    >
      {layout && uri ? (
        <Image source={{ uri }} accessibilityLabel={label} style={[styles.image, layout]} />
      ) : (
        <RemoteImage url={url} style={StyleSheet.absoluteFillObject} label={label} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { width: '100%', overflow: 'hidden', backgroundColor: colors.photoBg },
  image: { position: 'absolute' },
  fallback: { backgroundColor: colors.photoBg },
});
