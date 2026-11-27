import { motion } from 'framer-motion';
import type { LegacySpecies, PlantStage } from '../../shared/types.ts';
import { growthFor } from './growth.ts';
import { renderPlant } from './species.ts';

export interface PlantProps {
  species: LegacySpecies;
  seed: number;
  stage: PlantStage;
}

/** One legacy, procedurally-drawn plant — no images, pure SVG. Every other
 * species renders from public/plants/ instead (see species-art.ts). */
export function Plant({ species, seed, stage }: PlantProps) {
  const growth = growthFor(stage);
  const art = renderPlant(species, seed, growth);

  return (
    <motion.g
      key={stage}
      initial={{ opacity: 0, scale: 0.92, y: 5 }}
      animate={{ opacity: 1, scale: growth.scale, y: 0 }}
      transition={{ type: 'spring', stiffness: 220, damping: 18 }}
      style={{ transformOrigin: '0px 0px' }}
    >
      {art.fallen.map((leaf, i) => (
        <path key={`fallen-${i}`} d={leaf.d} fill={leaf.fill} opacity={0.85} />
      ))}
      {art.stem && <path d={art.stem.d} fill={art.stem.fill} />}
      {art.leaves.map((leaf, i) => (
        <path key={i} d={leaf.d} fill={leaf.fill} />
      ))}
      {art.flowers.map((flower, i) => (
        <circle
          key={i}
          cx={flower.cx}
          cy={flower.cy}
          r={flower.r}
          fill={flower.fill}
          opacity={growth.bloom}
        />
      ))}
    </motion.g>
  );
}
