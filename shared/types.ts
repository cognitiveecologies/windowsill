// The whole domain. Imported directly by both `server/` and `src/` with a
// relative path — no code generation step, no duplicated shape.

/**
 * The 13 species with real painted artwork (public/plants/<species>/<stage>.png,
 * cut from `plant icons/` by scripts/cut_plant_sheets.py). New people are
 * round-robined across these.
 */
export const SPECIES = [
  'bonsai',
  'cactus',
  'cholla',
  'daisy',
  'houseplant',
  'monstera',
  'oak',
  'orchid',
  'pine',
  'pothos',
  'sunflower',
  'wildflower',
  'zinnia',
] as const;

/**
 * From the original procedural plant engine (src/greenhouse/species.ts). No
 * artwork exists for these — kept only so people already tagged with one
 * keep rendering until reassigned by hand on their person page; never
 * offered to a newly potted person.
 */
export const LEGACY_SPECIES = ['fern', 'succulent', 'snake-plant', 'spider-plant', 'lavender'] as const;

export const ALL_SPECIES = [...SPECIES, ...LEGACY_SPECIES] as const;
export type Species = (typeof ALL_SPECIES)[number];
export type LegacySpecies = (typeof LEGACY_SPECIES)[number];

export function isLegacySpecies(species: Species): species is LegacySpecies {
  return (LEGACY_SPECIES as readonly string[]).includes(species);
}

/** Health is a ratio (see shared/health.ts); a stage is what the plant shows. */
export type Stage = 'thriving' | 'healthy' | 'thirsty' | 'wilting';
/** Not health at all — a separate state a plant can be rendered in instead. */
export type SpecialStage = 'just-potted' | 'dormant';
export type PlantStage = Stage | SpecialStage;

export interface Circle {
  id: string;
  name: string;
  blurb: string | null;
  windowDays: number;
  targetPoints: number;
  /** Renders at half width, sharing a row with the next half-width circle
   *  in sort order — for circles too short to want a full-width shelf. */
  halfWidth: boolean;
  sortOrder: number;
  createdAt: string;
  archivedAt: string | null;
}

export interface Person {
  id: string;
  circleId: string;
  name: string;
  species: Species;
  /** Stable integer used to vary a plant's geometry deterministically. */
  seed: number;
  windowDaysOverride: number | null;
  targetPointsOverride: number | null;
  dormantUntil: string | null;
  dormantReason: string | null;
  /** ISO date this person was added — the ramp-in origin for new plants. */
  pottedAt: string;
  sortOrder: number;
  createdAt: string;
  archivedAt: string | null;
}

export interface Channel {
  id: string;
  label: string;
  glyph: string;
  points: number;
  sortOrder: number;
  active: boolean;
}

/**
 * The garden contract: append-only, seq-cursored, never updated or deleted.
 * Undoing a touch writes a compensating row with `reversesSeq` pointing at
 * the original, refunding exactly the points originally awarded — the
 * original row is never touched. channelLabel/points are frozen at write
 * time so retuning the points table later never rewrites history.
 */
export interface TouchEvent {
  seq: number;
  personId: string;
  circleId: string;
  channelId: string;
  channelLabel: string;
  points: number;
  occurredAt: string;
  loggedAt: string;
  reversesSeq: number | null;
}

/** Health computed for one person as of "now" — see shared/health.ts. */
export interface PersonHealth {
  personId: string;
  windowDays: number;
  targetPoints: number;
  effectiveTarget: number;
  earned: number;
  ratio: number;
  stage: PlantStage;
  daysSincePotted: number;
  daysSinceLastTouch: number | null;
}

export interface PersonWithHealth extends Person {
  health: PersonHealth;
  /** One rules-based sentence, present only when thirsty or wilting. */
  prompt: string | null;
}

export interface CircleWithPeople extends Circle {
  people: PersonWithHealth[];
}

/** The one request that powers the whole greenhouse. */
export interface WindowsillState {
  circles: CircleWithPeople[];
  channels: Channel[];
}

export interface GardenSummary {
  totalEvents: number;
  totalPoints: number;
  peopleCount: number;
  circleCount: number;
  latestSeq: number;
}
