import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { isLegacySpecies, type PlantStage, type Species } from '../../shared/types.ts';
import { growthFor } from './growth.ts';
import { Plant } from './Plant.tsx';
import { plantImageSrc } from './species-art.ts';
import { POT_RIM, POT_TERRACOTTA, POT_TERRACOTTA_DARK, soilColor } from './palette.ts';

export interface PotProps {
  species: Species;
  seed: number;
  stage: PlantStage;
  name: string;
  /** Tapping the plant itself — the two-second log flow. */
  onClick?: () => void;
  /** When present, the name label links to that person's page. */
  personId?: string;
  size?: number;
}

/** Height of the procedural pot's own viewBox, at a width of 80 — the frame
 * a painted image is scaled to match so mixed shelves line up. */
const POT_ASPECT = 118 / 80;

/** A potted plant: soil, pot, name label. The unit everything else is built from. */
export function Pot({ species, seed, stage, name, onClick, personId, size = 88 }: PotProps) {
  const growth = growthFor(stage);
  const dormant = stage === 'dormant';
  const height = size * POT_ASPECT;

  const visual = isLegacySpecies(species) ? (
    <svg viewBox="-40 -78 80 118" width={size} height={height}>
      <Plant species={species} seed={seed} stage={stage} />
      <ellipse cx="0" cy="1" rx="15" ry="3.6" fill={soilColor(growth.soil)} />
      <path
        d="M -18 0 L 18 0 L 13 27 Q 0 30 -13 27 Z"
        fill={POT_TERRACOTTA}
        stroke={POT_TERRACOTTA_DARK}
        strokeWidth="1"
      />
      <ellipse cx="0" cy="0" rx="18.5" ry="3.4" fill={POT_RIM} stroke={POT_TERRACOTTA_DARK} strokeWidth="1" />
    </svg>
  ) : (
    // The painted pot art already includes its own pot and soil, so unlike
    // the procedural branch above, nothing else is layered around it here.
    <motion.div
      key={stage}
      initial={{ opacity: 0, scale: 0.92 }}
      animate={{ opacity: 1, scale: growth.scale }}
      transition={{ type: 'spring', stiffness: 220, damping: 18 }}
      style={{
        width: size,
        height,
        display: 'flex',
        alignItems: 'flex-end',
        justifyContent: 'center',
        transformOrigin: 'center bottom',
      }}
    >
      <img
        src={plantImageSrc(species, stage)}
        alt=""
        style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain', display: 'block' }}
      />
    </motion.div>
  );

  return (
    <div className={`pot${dormant ? ' pot-dormant' : ''}`} style={{ width: size }}>
      {onClick ? (
        <button type="button" className="pot-clickable" onClick={onClick} aria-label={`Log a touch with ${name}`}>
          {visual}
        </button>
      ) : (
        visual
      )}
      {personId ? (
        <Link to={`/person/${personId}`} className="pot-name">
          {name}
        </Link>
      ) : (
        name && <span className="pot-name">{name}</span>
      )}
    </div>
  );
}
