import type { LegacySpecies } from '../../shared/types.ts';
import type { GrowthParams } from './growth.ts';
import { derive, seededRandom } from './random.ts';
import { leafColor, type LeafStops } from './palette.ts';

/**
 * One shape generator per legacy species — fern, succulent, snake-plant,
 * spider-plant, lavender. These are the species from the original
 * procedural plant engine that have no painted artwork (see
 * shared/types.ts LEGACY_SPECIES); every other species renders from
 * public/plants/ instead (src/greenhouse/species-art.ts). All five read the
 * exact same GrowthParams shape from growth.ts and return the exact same
 * PlantArt shape.
 */

export interface LeafArt {
  d: string;
  fill: string;
}

export interface PlantArt {
  stem: LeafArt | null;
  leaves: LeafArt[];
  /** A leaf or two lying on the sill — only present when fullness has dropped. */
  fallen: LeafArt[];
  flowers: { cx: number; cy: number; r: number; fill: string }[];
}

type Arrangement = 'rosette' | 'upright-fan' | 'trailing' | 'spiky' | 'branching';

interface SpeciesProfile {
  arrangement: Arrangement;
  leafCountRange: [number, number];
  leafLengthRange: [number, number];
  leafWidthRatio: number;
  spreadDeg: number;
  stops: LeafStops;
  flowerColor: string;
  bladeCurve: number; // 0 straight blade .. 1 very curved (fern frond vs. snake plant)
}

const PROFILES: Record<LegacySpecies, SpeciesProfile> = {
  fern: {
    arrangement: 'branching',
    leafCountRange: [5, 9],
    leafLengthRange: [22, 34],
    leafWidthRatio: 0.22,
    spreadDeg: 150,
    stops: { lush: '#3f7a4f', dry: '#8a6a44' },
    flowerColor: '#e6c98a',
    bladeCurve: 0.85,
  },
  succulent: {
    arrangement: 'rosette',
    leafCountRange: [7, 12],
    leafLengthRange: [10, 16],
    leafWidthRatio: 0.55,
    spreadDeg: 360,
    stops: { lush: '#6fa07a', dry: '#b79a68' },
    flowerColor: '#e6a1c0',
    bladeCurve: 0.1,
  },
  'snake-plant': {
    arrangement: 'upright-fan',
    leafCountRange: [4, 7],
    leafLengthRange: [30, 42],
    leafWidthRatio: 0.16,
    spreadDeg: 34,
    stops: { lush: '#2c5c3c', dry: '#7d6b42' },
    flowerColor: '#e9e2c8',
    bladeCurve: 0.08,
  },
  'spider-plant': {
    arrangement: 'trailing',
    leafCountRange: [6, 10],
    leafLengthRange: [18, 28],
    leafWidthRatio: 0.2,
    spreadDeg: 160,
    stops: { lush: '#5c9a5a', dry: '#9c9a5c' },
    flowerColor: '#f2efe2',
    bladeCurve: 0.5,
  },
  lavender: {
    arrangement: 'spiky',
    leafCountRange: [8, 13],
    leafLengthRange: [18, 26],
    leafWidthRatio: 0.08,
    spreadDeg: 100,
    stops: { lush: '#5a7a5a', dry: '#8a7a5c' },
    flowerColor: '#8a6bb0',
    bladeCurve: 0.15,
  },
};

/** A single leaf blade: a base point, a tip, bowed to one side and sagged along droop. */
function leafPath(x: number, y: number, angleDeg: number, length: number, width: number, sag: number): string {
  const rad = (angleDeg * Math.PI) / 180;
  const dx = Math.sin(rad);
  const dy = -Math.cos(rad);
  const px = -dy;
  const py = dx;
  const tipX = x + dx * length;
  const tipY = y + dy * length;
  const midX = x + dx * length * 0.52 + px * sag * length * 0.12;
  const midY = y + dy * length * 0.52 + py * sag * length * 0.12 + sag * length * 0.22;
  const w = width / 2;
  const c1x = midX + px * w;
  const c1y = midY + py * w;
  const c2x = midX - px * w;
  const c2y = midY - py * w;
  return `M ${x} ${y} Q ${c1x} ${c1y} ${tipX} ${tipY} Q ${c2x} ${c2y} ${x} ${y} Z`;
}

function leafTip(x: number, y: number, angleDeg: number, length: number): { x: number; y: number } {
  const rad = (angleDeg * Math.PI) / 180;
  return { x: x + Math.sin(rad) * length, y: y - Math.cos(rad) * length };
}

function countFor(profile: SpeciesProfile, fullness: number): number {
  const [lo, hi] = profile.leafCountRange;
  return Math.max(2, Math.round(lo + (hi - lo) * fullness));
}

function lengthFor(profile: SpeciesProfile, fullness: number): number {
  const [lo, hi] = profile.leafLengthRange;
  return lo + (hi - lo) * (0.55 + fullness * 0.45);
}

/**
 * Renders one plant's leaves as an array of paths, from a base point at
 * (0, 0) — the top of the soil — growing upward (negative y).
 */
export function renderPlant(species: LegacySpecies, seed: number, growth: GrowthParams): PlantArt {
  const profile = PROFILES[species];
  const random = seededRandom(seed);
  const color = leafColor(profile.stops, growth.drain);
  const count = countFor(profile, growth.fullness);
  const length = lengthFor(profile, growth.fullness);
  const droopDeg = growth.droop * 55;

  const leaves: LeafArt[] = [];
  const tips: { x: number; y: number }[] = [];
  let stem: LeafArt | null = null;

  const jitter = (salt: number, spread: number) => (seededRandom(derive(seed, salt))() - 0.5) * spread;

  switch (profile.arrangement) {
    case 'rosette': {
      for (let i = 0; i < count; i++) {
        const base = (i / count) * 360;
        const angle = base + jitter(i, 14);
        // Outer leaves fan wider and droop more than the tight inner crown.
        const tier = i % 3 === 0 ? 1 : 0.65;
        const len = length * (0.75 + tier * 0.35) * (0.9 + random() * 0.2);
        const w = len * profile.leafWidthRatio;
        const outwardAngle = 55 + tier * 40;
        leaves.push({
          d: leafPath(0, 0, angle > 180 ? angle - 360 : angle, len, w, 0),
          fill: color,
        });
        tips.push(leafTip(0, 0, angle, len * (outwardAngle / 90)));
      }
      break;
    }
    case 'upright-fan': {
      for (let i = 0; i < count; i++) {
        const t = count === 1 ? 0.5 : i / (count - 1);
        const angle = -profile.spreadDeg / 2 + t * profile.spreadDeg + jitter(i, 8);
        const len = length * (0.85 + random() * 0.3);
        const w = len * profile.leafWidthRatio;
        const sag = growth.droop * (0.4 + Math.abs(t - 0.5));
        const bentAngle = angle + Math.sign(angle || 1) * droopDeg * profile.bladeCurve;
        leaves.push({ d: leafPath(0, 0, bentAngle, len, w, sag), fill: color });
        tips.push(leafTip(0, 0, bentAngle, len));
      }
      break;
    }
    case 'trailing': {
      const uprightCount = Math.max(2, Math.round(count * 0.4));
      for (let i = 0; i < count; i++) {
        const isUpright = i < uprightCount;
        const t = isUpright ? i / Math.max(1, uprightCount - 1) : (i - uprightCount) / Math.max(1, count - uprightCount - 1);
        const baseAngle = isUpright ? -40 + t * 80 : 100 + t * (profile.spreadDeg - 20);
        const angle = baseAngle + jitter(i, 10) + (isUpright ? droopDeg * 0.3 : droopDeg * 0.9);
        const len = length * (isUpright ? 0.65 : 1) * (0.85 + random() * 0.3);
        const w = len * profile.leafWidthRatio;
        const sag = isUpright ? growth.droop * 0.3 : growth.droop;
        leaves.push({ d: leafPath(0, 0, angle, len, w, sag), fill: color });
        if (isUpright) tips.push(leafTip(0, 0, angle, len));
      }
      break;
    }
    case 'spiky': {
      for (let i = 0; i < count; i++) {
        const base = (i / count) * profile.spreadDeg - profile.spreadDeg / 2;
        const angle = profile.spreadDeg >= 360 ? (i / count) * 360 + jitter(i, 10) : base + jitter(i, 10);
        const wrapped = angle > 180 ? angle - 360 : angle;
        const len = length * (0.8 + random() * 0.35);
        const w = Math.max(1.4, len * profile.leafWidthRatio);
        const sag = growth.droop * (Math.abs(wrapped) > 90 ? 0.2 : 0.55);
        leaves.push({ d: leafPath(0, 0, wrapped + sag * droopDeg * 0.5, len, w, sag), fill: color });
        if (Math.abs(wrapped) < 40) tips.push(leafTip(0, 0, wrapped, len));
      }
      break;
    }
    case 'branching': {
      // Only fern uses this arrangement now — bonsai (the other original
      // user) moved to painted artwork along with cactus, monstera, pothos
      // and orchid; see shared/types.ts SPECIES.
      const trunkLen = length * 0.55;
      const trunkBend = jitter(99, 14);
      const trunkTip = leafTip(0, 0, trunkBend, trunkLen);
      const trunkColor = leafColor(profile.stops, Math.min(1, growth.drain + 0.2));
      stem = {
        d: `M -2.4 0 Q ${trunkBend * 0.2} ${-trunkLen * 0.5} ${trunkTip.x} ${trunkTip.y} L ${trunkTip.x + 2.4} ${trunkTip.y} Q ${trunkBend * 0.2 + 2.4} ${-trunkLen * 0.5} 2.4 0 Z`,
        fill: trunkColor,
      };
      for (let i = 0; i < count; i++) {
        const t = count === 1 ? 0.5 : i / (count - 1);
        const originX = trunkTip.x * (0.3 + t * 0.7) + jitter(i + 40, 6);
        const originY = trunkTip.y * (0.3 + t * 0.7);
        const angle = -profile.spreadDeg / 2 + t * profile.spreadDeg + jitter(i, 16) + droopDeg;
        const len = length * 0.7 * (0.85 + random() * 0.3);
        const w = len * profile.leafWidthRatio;
        const sag = growth.droop * 0.7;
        leaves.push({
          d: leafPath(originX, originY, angle, len, w, sag),
          fill: color,
        });
      }
      tips.push(trunkTip);
      break;
    }
  }

  const fallen: LeafArt[] = [];
  if (growth.fullness < 0.55) {
    const fallenCount = growth.fullness < 0.35 ? 2 : 1;
    for (let i = 0; i < fallenCount; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const x = side * (10 + jitter(200 + i, 6));
      const len = length * 0.4;
      fallen.push({ d: leafPath(x, 2, side * 95, len, len * profile.leafWidthRatio, 0.3), fill: color });
    }
  }

  const flowers: PlantArt['flowers'] = [];
  if (growth.bloom > 0) {
    const flowerSpots = tips.slice(0, Math.min(3, tips.length));
    for (const spot of flowerSpots) {
      flowers.push({ cx: spot.x, cy: spot.y, r: 3.2, fill: profile.flowerColor });
    }
  }

  return { stem, leaves, fallen, flowers };
}
