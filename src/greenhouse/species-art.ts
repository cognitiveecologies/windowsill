import type { PlantStage, Species } from '../../shared/types.ts';

/**
 * The 4 real health stages each have their own painted frame in
 * public/plants/<species>/. The two special stages have no dedicated art —
 * they reuse the closest frame and let Pot's own scale/opacity treatment
 * (growth.scale, the .pot-dormant class) carry the difference, the same way
 * the procedural engine leans on GrowthParams rather than new geometry.
 */
const FRAME_FOR: Record<PlantStage, 'thriving' | 'healthy' | 'thirsty' | 'wilting'> = {
  thriving: 'thriving',
  healthy: 'healthy',
  thirsty: 'thirsty',
  wilting: 'wilting',
  'just-potted': 'thriving',
  dormant: 'healthy',
};

export function plantImageSrc(species: Species, stage: PlantStage): string {
  return `/plants/${species}/${FRAME_FOR[stage]}.png`;
}
