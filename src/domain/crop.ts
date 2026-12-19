export interface CropInput {
  imageWidth: number;
  imageHeight: number;
  /** width divided by height of the result */
  aspect: number;
  /** 1 shows as much of the photo as the shape allows */
  zoom: number;
  /** -1 is the left or top edge, 0 is centred, 1 is the right or bottom edge */
  offsetX: number;
  offsetY: number;
}

export interface CropRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export const MIN_ZOOM = 1;
export const MAX_ZOOM = 4;

export function clampZoom(zoom: number): number {
  if (!Number.isFinite(zoom)) return MIN_ZOOM;
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom));
}

export function clampOffset(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(-1, value));
}

/** The part of the photo, in photo pixels, that the chosen zoom and position keep. */
export function cropRect(input: CropInput): CropRect {
  const zoom = clampZoom(input.zoom);
  const baseWidth = Math.min(input.imageWidth, input.imageHeight * input.aspect);
  const width = baseWidth / zoom;
  const height = width / input.aspect;
  const roomX = input.imageWidth - width;
  const roomY = input.imageHeight - height;
  return {
    x: (roomX / 2) * (1 + clampOffset(input.offsetX)),
    y: (roomY / 2) * (1 + clampOffset(input.offsetY)),
    width,
    height,
  };
}

/** Where to draw the whole photo inside a frame so the frame shows exactly the crop. */
export function previewLayout(input: CropInput, frameWidth: number): { width: number; height: number; left: number; top: number } {
  const rect = cropRect(input);
  const scale = frameWidth / rect.width;
  return {
    width: input.imageWidth * scale,
    height: input.imageHeight * scale,
    left: 0 - rect.x * scale,
    top: 0 - rect.y * scale,
  };
}

/** Dragging the photo by a number of frame pixels moves the crop the other way. */
export function panBy(input: CropInput, dx: number, dy: number, frameWidth: number): { offsetX: number; offsetY: number } {
  const rect = cropRect(input);
  const scale = frameWidth / rect.width;
  const roomX = input.imageWidth - rect.width;
  const roomY = input.imageHeight - rect.height;
  const x = rect.x - dx / scale;
  const y = rect.y - dy / scale;
  return {
    offsetX: roomX > 0.5 ? clampOffset(x / (roomX / 2) - 1) : 0,
    offsetY: roomY > 0.5 ? clampOffset(y / (roomY / 2) - 1) : 0,
  };
}
