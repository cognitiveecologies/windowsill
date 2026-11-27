/**
 * Hand-picked color stops, interpolated only along a plant's own drain
 * parameter (0 lush → 1 dry) — never a generated ramp. Each species leans a
 * little differently so a shelf of ten doesn't read as one green repeated.
 */

function hexToRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function rgbToHex([r, g, b]: [number, number, number]): string {
  const c = (v: number) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0');
  return `#${c(r)}${c(g)}${c(b)}`;
}

export function lerpColor(a: string, b: string, t: number): string {
  const clamped = Math.min(1, Math.max(0, t));
  const [ar, ag, ab] = hexToRgb(a);
  const [br, bg, bb] = hexToRgb(b);
  return rgbToHex([ar + (br - ar) * clamped, ag + (bg - ag) * clamped, ab + (bb - ab) * clamped]);
}

export const SOIL_MOIST = '#3b2a1d';
export const SOIL_DRY = '#c9b28c';
export function soilColor(soil: number): string {
  return lerpColor(SOIL_MOIST, SOIL_DRY, soil);
}

export const POT_TERRACOTTA = '#c1714a';
export const POT_TERRACOTTA_DARK = '#9a5936';
export const POT_RIM = '#d68a5f';

/** A species' own lush → dry leaf stops. */
export interface LeafStops {
  lush: string;
  dry: string;
}

export function leafColor(stops: LeafStops, drain: number): string {
  return lerpColor(stops.lush, stops.dry, drain);
}
