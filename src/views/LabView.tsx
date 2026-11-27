import { ALL_SPECIES, type PlantStage } from '../../shared/types.ts';
import { Pot } from '../greenhouse/Pot.tsx';

const STAGES: PlantStage[] = ['just-potted', 'thriving', 'healthy', 'thirsty', 'wilting', 'dormant'];

/** Scratch route for tuning the plant art: every species at every stage, one screen. */
export function LabView() {
  return (
    <div className="card">
      <h2 style={{ marginBottom: 14 }}>Species lab</h2>
      <div className="lab-grid">
        {ALL_SPECIES.map((species) => (
          <div className="lab-cell" key={species}>
            <h3>{species}</h3>
            <div className="lab-stage-row">
              {STAGES.map((stage) => (
                <div key={stage} style={{ textAlign: 'center' }}>
                  <Pot species={species} seed={42} stage={stage} name="" size={68} />
                  <div className="lab-stage-label">{stage}</div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
