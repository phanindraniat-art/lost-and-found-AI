import { clamp01 } from "@/utils/cn";

const EARTH_RADIUS_KM = 6371;

function toRadians(deg: number): number {
  return (deg * Math.PI) / 180;
}

/**
 * Computes great-circle distance in kilometers between two coordinates.
 */
export function haversineDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const dLat = toRadians(lat2 - lat1);
  const dLng = toRadians(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(lat1)) *
      Math.cos(toRadians(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return EARTH_RADIUS_KM * c;
}

/**
 * Obfuscates exact coordinates to protect reporter privacy on public maps (~400m grid).
 */
export function obfuscateCoordinates(
  lat: number | null | undefined,
  lng: number | null | undefined
): { approxLat: number | null; approxLng: number | null } {
  if (
    typeof lat !== "number" ||
    typeof lng !== "number" ||
    !Number.isFinite(lat) ||
    !Number.isFinite(lng)
  ) {
    return { approxLat: null, approxLng: null };
  }
  // Round to 2 decimal places (~1.1 km) with small deterministic step (~300m)
  const approxLat = Math.round(lat * 200) / 200;
  const approxLng = Math.round(lng * 200) / 200;
  return { approxLat, approxLng };
}

/**
 * Computes normalized [0, 1] location compatibility score.
 * Returns null if neither coordinate pairs nor meaningful text locations are comparable.
 */
export function computeLocationSimilarity(
  latA: number | null | undefined,
  lngA: number | null | undefined,
  locTextA: string,
  latB: number | null | undefined,
  lngB: number | null | undefined,
  locTextB: string,
  maxRadiusKm = 50
): number | null {
  if (
    typeof latA === "number" &&
    typeof lngA === "number" &&
    typeof latB === "number" &&
    typeof lngB === "number"
  ) {
    const km = haversineDistanceKm(latA, lngA, latB, lngB);
    // Smooth exponential/linear decay within maxRadiusKm
    return clamp01(Math.exp(-km / (maxRadiusKm * 0.35)));
  }

  const tokensA = tokenizeLocation(locTextA);
  const tokensB = tokenizeLocation(locTextB);
  if (tokensA.size === 0 || tokensB.size === 0) return null;

  let overlap = 0;
  for (const token of tokensA) {
    if (tokensB.has(token)) overlap += 1;
  }
  const union = new Set([...tokensA, ...tokensB]).size;
  return union === 0 ? null : clamp01(overlap / union);
}

function tokenizeLocation(text: string): Set<string> {
  return new Set(
    text
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, " ")
      .split(/\s+/)
      .filter((t) => t.length >= 2)
  );
}
