/** Parse a GPX export and sum track distance. This is a self-import, not a verified race result. */

export type GpxDistance =
  | { ok: true; distanceKm: number; pointCount: number; name: string | null }
  | { ok: false; error: string };

function toRad(value: number): number {
  return (value * Math.PI) / 180;
}

function haversineKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const earth = 6371;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * earth * Math.asin(Math.min(1, Math.sqrt(h)));
}

function readPoints(xml: string): { lat: number; lng: number }[] {
  const points: { lat: number; lng: number }[] = [];
  const pattern = /<(?:trkpt|rtept|wpt)\b[^>]*\blat="([^"]+)"[^>]*\blon="([^"]+)"[^>]*>/gi;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(xml))) {
    const lat = Number(match[1]);
    const lng = Number(match[2]);
    if (Number.isFinite(lat) && Number.isFinite(lng)) points.push({ lat, lng });
  }
  return points;
}

function readName(xml: string): string | null {
  const match = xml.match(/<name>([^<]+)<\/name>/i);
  const value = match?.[1]?.trim();
  return value || null;
}

export function distanceKmFromGpx(xml: string): GpxDistance {
  const text = xml.trim();
  if (!text) return { ok: false, error: 'That file is empty.' };
  if (!/<gpx[\s>]/i.test(text)) return { ok: false, error: 'That file is not a GPX export. Export a route or activity from your watch as .gpx.' };
  const points = readPoints(text);
  if (points.length < 2) return { ok: false, error: 'That GPX has no track points to measure.' };
  let meters = 0;
  for (let index = 1; index < points.length; index += 1) {
    const previous = points[index - 1]!;
    const current = points[index]!;
    meters += haversineKm(previous, current);
  }
  return {
    ok: true,
    distanceKm: Math.round(meters * 100) / 100,
    pointCount: points.length,
    name: readName(text),
  };
}
