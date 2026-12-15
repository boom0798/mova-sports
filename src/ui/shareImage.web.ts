import html2canvas from 'html2canvas';
import type { RefObject } from 'react';
import type { View } from 'react-native';

export type ShareOutcome = 'shared' | 'saved' | 'text' | 'cancelled';

/** Web: draw the card to a PNG. Use the browser's share sheet when it takes files, otherwise download it. */
export async function shareCard(ref: RefObject<View | null>, message: string, fileName: string): Promise<ShareOutcome> {
  const node = ref.current as unknown as HTMLElement | null;
  if (!node) throw new Error('The card is not ready yet.');
  const canvas = await html2canvas(node, { backgroundColor: null, scale: 2, useCORS: true, logging: false });
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('Could not make the picture.');
  const file = new File([blob], fileName, { type: 'image/png' });
  if (typeof navigator !== 'undefined' && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], text: message });
      return 'shared';
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return 'cancelled';
    }
  }
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return 'saved';
}
