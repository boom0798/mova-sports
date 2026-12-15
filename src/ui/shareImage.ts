import * as Sharing from 'expo-sharing';
import type { RefObject } from 'react';
import { Share, type View } from 'react-native';
import { captureRef } from 'react-native-view-shot';

export type ShareOutcome = 'shared' | 'saved' | 'text' | 'cancelled';

/** Phones: turn the card into a PNG and open the share sheet with it. Falls back to sharing the words. */
export async function shareCard(ref: RefObject<View | null>, message: string, fileName: string): Promise<ShareOutcome> {
  void fileName;
  if (ref.current && (await Sharing.isAvailableAsync())) {
    const uri = await captureRef(ref, { format: 'png', quality: 1, result: 'tmpfile' });
    await Sharing.shareAsync(uri, { mimeType: 'image/png', UTI: 'public.png', dialogTitle: 'Share your result' });
    return 'shared';
  }
  const result = await Share.share({ message });
  return result.action === Share.dismissedAction ? 'cancelled' : 'text';
}
