import { createElement, useState, type ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, text } from './theme';

const web = createElement as unknown as (type: string, props: object | null, ...children: ReactNode[]) => ReactNode;

export function PhotoField({ value, onChange }: { value: string; onChange: (url: string) => void }) {
  const [name, setName] = useState('');
  if (Platform.OS === 'web') {
    return (
      <View style={styles.box}>
        {web(
          'label',
          null,
          <Text style={styles.label}>{name || 'Add a photo'}</Text>,
          web('input', {
            type: 'file',
            accept: 'image/*',
            'aria-label': 'Add a photo',
            onChange: (event: { currentTarget: { files?: ArrayLike<File> } }) => {
              const file = event.currentTarget.files?.[0];
              if (!file) return;
              const reader = new FileReader();
              reader.onload = () => {
                onChange(String(reader.result ?? ''));
                setName(file.name);
              };
              reader.readAsDataURL(file);
            },
          }),
        )}
        {value ? (
          <Pressable accessibilityRole="button" accessibilityLabel="Remove photo" onPress={() => onChange('')}>
            <Text style={styles.remove}>Remove photo</Text>
          </Pressable>
        ) : null}
      </View>
    );
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Add a photo"
      style={styles.box}
      onPress={() => {
        void pickNative(onChange, setName);
      }}
    >
      <Text style={styles.label}>{name || 'Add a photo'}</Text>
    </Pressable>
  );
}

async function pickNative(onChange: (url: string) => void, setName: (name: string) => void) {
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
  if (asset.base64) onChange(`data:${asset.mimeType ?? 'image/jpeg'};base64,${asset.base64}`);
  else if (asset.uri) onChange(asset.uri);
  setName(asset.fileName ?? 'Photo added');
}

const styles = StyleSheet.create({
  box: { gap: 8, marginBottom: 12 },
  label: { ...text(15, '700', colors.link) },
  remove: { ...text(13, '600', colors.muted) },
});
