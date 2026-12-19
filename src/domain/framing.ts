import { clampOffset, clampZoom } from './crop';

/** How a post photo is framed when it is shown. Missing framing keeps the old cover crop. */
export interface PhotoFraming {
  /** width divided by height of the frame */
  aspect: number;
  zoom: number;
  offsetX: number;
  offsetY: number;
}

export const POST_SHAPES = [
  { value: '1.7778', label: 'Wide (16:9)' },
  { value: '1', label: 'Square' },
  { value: '0.8', label: 'Tall (4:5)' },
  { value: '2.5', label: 'Banner (5:2)' },
] as const;

export const DEFAULT_POST_ASPECT = 1.7778;

export const DEFAULT_POST_FRAMING: PhotoFraming = {
  aspect: DEFAULT_POST_ASPECT,
  zoom: 1,
  offsetX: 0,
  offsetY: 0,
};

export function normalizeFraming(value: Partial<PhotoFraming> | null | undefined): PhotoFraming | null {
  if (!value) return null;
  const aspect = Number(value.aspect);
  if (!Number.isFinite(aspect) || aspect < 0.4 || aspect > 3) return null;
  return {
    aspect,
    zoom: clampZoom(Number(value.zoom ?? 1)),
    offsetX: clampOffset(Number(value.offsetX ?? 0)),
    offsetY: clampOffset(Number(value.offsetY ?? 0)),
  };
}

export function framingFromColumns(row: {
  crop_aspect?: unknown;
  crop_zoom?: unknown;
  crop_offset_x?: unknown;
  crop_offset_y?: unknown;
}): PhotoFraming | null {
  if (row.crop_aspect == null || row.crop_aspect === '') return null;
  return normalizeFraming({
    aspect: Number(row.crop_aspect),
    zoom: row.crop_zoom == null ? 1 : Number(row.crop_zoom),
    offsetX: row.crop_offset_x == null ? 0 : Number(row.crop_offset_x),
    offsetY: row.crop_offset_y == null ? 0 : Number(row.crop_offset_y),
  });
}

export function framingColumns(framing: PhotoFraming | null | undefined): {
  crop_aspect: number | null;
  crop_zoom: number | null;
  crop_offset_x: number | null;
  crop_offset_y: number | null;
} {
  const next = normalizeFraming(framing);
  if (!next) {
    return { crop_aspect: null, crop_zoom: null, crop_offset_x: null, crop_offset_y: null };
  }
  return {
    crop_aspect: next.aspect,
    crop_zoom: next.zoom,
    crop_offset_x: next.offsetX,
    crop_offset_y: next.offsetY,
  };
}
