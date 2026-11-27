import type { PlantStage } from '../../shared/types.ts';

/**
 * The five parameters every species reads to go from thriving to wilting.
 * Adding a species never touches this file; retuning health never touches
 * a species file — they only ever talk through this shape.
 */
export interface GrowthParams {
  /** 0 upright .. 1 fully drooped over. */
  droop: number;
  /** 0 lush green .. 1 dry and tan. */
  drain: number;
  /** 0..1 — scales leaf count and length. */
  fullness: number;
  /** 0 dark, moist soil .. 1 pale, cracked soil. */
  soil: number;
  /** 0..1 opacity of the species' bloom accent — only above 0 at `thriving`. */
  bloom: number;
  /** Overall size multiplier — small for a fresh seedling. */
  scale: number;
}

const GROWTH: Record<PlantStage, GrowthParams> = {
  thriving: { droop: 0, drain: 0, fullness: 1, soil: 0, bloom: 1, scale: 1 },
  healthy: { droop: 0.12, drain: 0.15, fullness: 0.88, soil: 0.28, bloom: 0, scale: 1 },
  thirsty: { droop: 0.45, drain: 0.5, fullness: 0.66, soil: 0.62, bloom: 0, scale: 0.95 },
  wilting: { droop: 0.8, drain: 0.85, fullness: 0.42, soil: 0.92, bloom: 0, scale: 0.9 },
  'just-potted': { droop: 0.05, drain: 0.05, fullness: 0.35, soil: 0.15, bloom: 0, scale: 0.55 },
  // Sleeping, not dying — soft and closed rather than parched.
  dormant: { droop: 0.22, drain: 0.1, fullness: 0.6, soil: 0.2, bloom: 0, scale: 0.85 },
};

export function growthFor(stage: PlantStage): GrowthParams {
  return GROWTH[stage];
}
