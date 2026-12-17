// Neighbourhoods a player can pick when they look for sports partners.
// MOVA never uses device GPS for matching. A player picks a coarse area instead, and distance is measured
// between area centres, then rounded. Other players never see the area, only a rounded distance and the city.
//
// The centre points below are APPROXIMATE (rough middle of each barangay or district, to about 1 km).
// They only need to be good enough to tell "nearby" from "across town". Keep them in step with
// supabase/migrations/0016_partner_matching.sql, which stores the same centres server-side.
import type { City } from './types';

export interface Area {
  /** Stable code saved with a player's settings, like "tagum-apokon". */
  code: string;
  city: City;
  label: string;
  /** Approximate centre. Never sent to other players. */
  lat: number;
  lng: number;
}

export const AREAS: readonly Area[] = [
  // Davao City (approximate centres)
  { code: 'davao-poblacion', city: 'davao', label: 'Poblacion', lat: 7.07, lng: 125.611 },
  { code: 'davao-bajada', city: 'davao', label: 'Bajada', lat: 7.088, lng: 125.612 },
  { code: 'davao-lanang', city: 'davao', label: 'Lanang', lat: 7.102, lng: 125.64 },
  { code: 'davao-buhangin', city: 'davao', label: 'Buhangin', lat: 7.115, lng: 125.615 },
  { code: 'davao-matina', city: 'davao', label: 'Matina', lat: 7.06, lng: 125.588 },
  { code: 'davao-ecoland', city: 'davao', label: 'Ecoland', lat: 7.054, lng: 125.601 },
  { code: 'davao-talomo', city: 'davao', label: 'Talomo', lat: 7.048, lng: 125.565 },
  { code: 'davao-toril', city: 'davao', label: 'Toril', lat: 7.017, lng: 125.499 },
  // Tagum City (approximate centres)
  { code: 'tagum-magugpo', city: 'tagum', label: 'Magugpo Poblacion', lat: 7.448, lng: 125.807 },
  { code: 'tagum-visayan-village', city: 'tagum', label: 'Visayan Village', lat: 7.465, lng: 125.815 },
  { code: 'tagum-apokon', city: 'tagum', label: 'Apokon', lat: 7.433, lng: 125.832 },
  { code: 'tagum-mankilam', city: 'tagum', label: 'Mankilam', lat: 7.456, lng: 125.788 },
  { code: 'tagum-la-filipina', city: 'tagum', label: 'La Filipina', lat: 7.48, lng: 125.795 },
  { code: 'tagum-canocotan', city: 'tagum', label: 'Canocotan', lat: 7.425, lng: 125.802 },
  { code: 'tagum-madaum', city: 'tagum', label: 'Madaum', lat: 7.37, lng: 125.833 },
];

export function areasFor(city: City): Area[] {
  return AREAS.filter((area) => area.city === city);
}

export function findArea(code: string | null | undefined): Area | null {
  if (!code) return null;
  return AREAS.find((area) => area.code === code) ?? null;
}

/** True when the code is a known area in that city. */
export function isAreaInCity(city: City, code: string | null | undefined): boolean {
  return findArea(code)?.city === city;
}
