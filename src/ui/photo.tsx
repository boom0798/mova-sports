import { createElement, useState, type ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { DEFAULT_POST_FRAMING, POST_SHAPES, type PhotoFraming } from '../domain/framing';
import { CropEditor } from './cropEditor';
import { colors, text } from './theme';

const web = createElement as unknown as (type: string, props: object | null, ...children: ReactNode[]) => ReactNode;

export function PhotoField({
  value,
  onChange,
  framing,
  onFraming,
  adjustable = false,
}: {
  value: string;
  onChange: (url: string) => void;
  framing?: PhotoFraming | null;
  onFraming?: (next: PhotoFraming | null) => void;
  adjustable?: boolean;
}) {
  const [name, setName] = useState('');
  const current = framing ?? DEFAULT_POST_FRAMING;
  const shape = String(current.aspect);

  function choose(url: string, fileName: string) {
    onChange(url);
    setName(fileName);
    if (adjustable) onFraming?.({ ...DEFAULT_POST_FRAMING });
  }

  function clear() {
    onChange('');
    setName('');
    onFraming?.(null);
  }

  function patch(next: Partial<PhotoFraming>) {
    onFraming?.({ ...current, ...next });
  }

  const picker =
    Platform.OS === 'web' ? (
      web(
        'label',
        null,
        <Text style={styles.label}>{name || (value ? 'Photo added' : 'Add a photo')}</Text>,
        web('input', {
          type: 'file',
          accept: 'image/*',
          'aria-label': 'Add a photo',
          onChange: (event: { currentTarget: { files?: ArrayLike<File> } }) => {
            const file = event.currentTarget.files?.[0];
            if (!file) return;
            const reader = new FileReader();
            reader.onload = () => choose(String(reader.result ?? ''), file.name);
            reader.readAsDataURL(file);
          },
        }),
      )
    ) : (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Add a photo"
        onPress={() => {
          void pickNative(choose);
        }}
      >
        <Text style={styles.label}>{name || (value ? 'Photo added' : 'Add a photo')}</Text>
      </Pressable>
    );

  return (
    <View style={styles.box}>
      {picker}
      {value && adjustable ? (
        <View style={styles.editor}>
          <Text style={styles.help}>Drag to move, pinch or use the slider to zoom, and pick a shape. This frame is how the photo will look in the feed, on the post page, and on the profile.</Text>
          <Text style={styles.previewLabel}>Feed and post preview</Text>
          <CropEditor
            source={value}
            aspect={current.aspect}
            zoom={current.zoom}
            offset={{ x: current.offsetX, y: current.offsetY }}
            shape={POST_SHAPES.some((item) => item.value === shape) ? shape : String(DEFAULT_POST_FRAMING.aspect)}
            shapes={[...POST_SHAPES]}
            onOffset={(offset) => patch({ offsetX: offset.x, offsetY: offset.y })}
            onZoom={(zoom) => patch({ zoom })}
            onShape={(next) => patch({ aspect: Number(next), offsetX: 0, offsetY: 0 })}
          />
        </View>
      ) : null}
      {value ? (
        <Pressable accessibilityRole="button" accessibilityLabel="Remove photo" onPress={clear}>
          <Text style={styles.remove}>Remove photo</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

async function pickNative(onChoose: (url: string, fileName: string) => void) {
  const ImagePicker = await import('expo-image-picker');
  const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!permission.granted) return;
  const result = await ImagePicker.launchImageLibraryAsync({
    base64: true,
    quality: 0.6,
    mediaTypes: ['images'],
  });
  const asset = result.canceled ? null : result.assets[0];
  if (!asset) return;
  if (asset.base64) onChoose(`data:${asset.mimeType ?? 'image/jpeg'};base64,${asset.base64}`, asset.fileName ?? 'Photo added');
  else if (asset.uri) onChoose(asset.uri, asset.fileName ?? 'Photo added');
}

const styles = StyleSheet.create({
  box: { gap: 8, marginBottom: 12 },
  label: { ...text(15, '700', colors.link) },
  remove: { ...text(13, '600', colors.muted) },
  editor: { gap: 8 },
  help: { ...text(14, '500', colors.muted), lineHeight: 20 },
  previewLabel: { ...text(13, '600', colors.muted) },
});
