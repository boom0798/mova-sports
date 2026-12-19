import { createElement, useEffect, useMemo, useRef, useState } from 'react';
import { Image, PanResponder, Platform, StyleSheet, Text, View } from 'react-native';
import { MAX_ZOOM, MIN_ZOOM, clampZoom, panBy, previewLayout, type CropInput } from '../domain/crop';
import { Button, Select } from './components';
import { colors, text } from './theme';

export const CROP_SHAPES = [
  { value: '1', label: 'Square' },
  { value: '1.7778', label: 'Wide (16:9)' },
  { value: '2.5', label: 'Banner (5:2)' },
  { value: '0.8', label: 'Tall (4:5)' },
];

function touchDistance(touches: ArrayLike<{ pageX: number; pageY: number }>): number {
  const a = touches[0];
  const b = touches[1];
  if (!a || !b) return 0;
  return Math.hypot(a.pageX - b.pageX, a.pageY - b.pageY);
}

export function CropEditor({
  source,
  aspect,
  zoom,
  offset,
  round = false,
  maxFrameWidth,
  shape,
  shapes,
  onOffset,
  onZoom,
  onShape,
  onSize,
  onMoved,
}: {
  source: string | null;
  aspect: number;
  zoom: number;
  offset: { x: number; y: number };
  round?: boolean;
  maxFrameWidth?: number;
  shape?: string;
  shapes?: { value: string; label: string }[];
  onOffset: (next: { x: number; y: number }) => void;
  onZoom: (next: number) => void;
  onShape?: (next: string) => void;
  onSize?: (size: { width: number; height: number } | null) => void;
  onMoved?: () => void;
}) {
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  const [frameWidth, setFrameWidth] = useState(0);
  const [openError, setOpenError] = useState(false);

  useEffect(() => {
    setSize(null);
    setOpenError(false);
    onSize?.(null);
    if (!source) return;
    let live = true;
    Image.getSize(
      source,
      (width, height) => {
        if (!live) return;
        const next = { width, height };
        setSize(next);
        onSize?.(next);
      },
      () => {
        if (!live) return;
        setOpenError(true);
        onSize?.(null);
      },
    );
    return () => {
      live = false;
    };
  }, [source]);

  const input: CropInput | null = size
    ? { imageWidth: size.width, imageHeight: size.height, aspect, zoom, offsetX: offset.x, offsetY: offset.y }
    : null;
  const width = maxFrameWidth ? Math.min(frameWidth, maxFrameWidth) : frameWidth;
  const layout = input && width > 0 ? previewLayout(input, width) : null;

  const live = useRef({
    input,
    width,
    zoom,
    start: { x: 0, y: 0 },
    pinch: 0,
    pinchZoom: 1,
    onOffset,
    onZoom,
    onMoved,
  });
  live.current.input = input;
  live.current.width = width;
  live.current.zoom = zoom;
  live.current.onOffset = onOffset;
  live.current.onZoom = onZoom;
  live.current.onMoved = onMoved;

  const responder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: (event) => {
          const now = live.current.input;
          live.current.start = { x: now?.offsetX ?? 0, y: now?.offsetY ?? 0 };
          const touches = event.nativeEvent.touches;
          live.current.pinch = touches && touches.length >= 2 ? touchDistance(touches) : 0;
          live.current.pinchZoom = live.current.zoom;
        },
        onPanResponderMove: (event, gesture) => {
          const now = live.current.input;
          if (!now || live.current.width <= 0) return;
          const touches = event.nativeEvent.touches;
          if (touches && touches.length >= 2) {
            const span = touchDistance(touches);
            if (live.current.pinch <= 0) {
              live.current.pinch = span;
              live.current.pinchZoom = live.current.zoom;
              return;
            }
            if (span > 0) {
              live.current.onZoom(clampZoom(live.current.pinchZoom * (span / live.current.pinch)));
              live.current.onMoved?.();
            }
            return;
          }
          live.current.pinch = 0;
          const next = panBy({ ...now, offsetX: live.current.start.x, offsetY: live.current.start.y }, gesture.dx, gesture.dy, live.current.width);
          live.current.onOffset({ x: next.offsetX, y: next.offsetY });
          live.current.onMoved?.();
        },
      }),
    [],
  );

  function changeZoom(next: number) {
    onZoom(clampZoom(next));
    onMoved?.();
  }

  function nudge(dx: number, dy: number) {
    if (!input || width <= 0) return;
    const next = panBy(input, dx, dy, width);
    onOffset({ x: next.offsetX, y: next.offsetY });
    onMoved?.();
  }

  function reset() {
    onZoom(1);
    onOffset({ x: 0, y: 0 });
  }

  return (
    <View style={styles.wrap}>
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
            {...(Platform.OS === 'web'
              ? ({
                  onWheel: (event: { preventDefault: () => void; deltaY: number }) => {
                    event.preventDefault();
                    changeZoom(zoom + (event.deltaY < 0 ? 0.12 : -0.12));
                  },
                } as object)
              : null)}
          >
            {source && layout ? (
              <Image
                source={{ uri: source }}
                accessibilityLabel="Photo being cropped"
                style={[styles.image, layout, Platform.OS === 'web' ? ({ pointerEvents: 'none' } as object) : null]}
              />
            ) : (
              <Text style={styles.placeholder}>{openError ? 'That photo could not be opened.' : source ? 'Opening photo…' : 'No photo yet'}</Text>
            )}
          </View>
        ) : null}
      </View>

      {source && input ? (
        <View style={styles.tools}>
          <Text style={styles.label}>Zoom (pinch, scroll, or slider)</Text>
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
          {round || !shapes || !shape || !onShape ? null : <Select label="Shape" value={shape} options={shapes} onValue={onShape} />}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 12 },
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
});
