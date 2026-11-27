import type { CircleWithPeople } from '../../shared/types.ts';
import { Pot } from './Pot.tsx';

export interface ShelfProps {
  circle: CircleWithPeople;
  /** Tapping a plant opens the quick-log popover for that person. */
  onWater: (personId: string) => void;
}

/** One circle's shelf: its window/target caption, then its people, thirstiest leftmost. */
export function Shelf({ circle, onWater }: ShelfProps) {
  const sorted = [...circle.people].sort((a, b) => a.health.ratio - b.health.ratio);

  return (
    <section className="shelf-section">
      <header className="shelf-header">
        <h2>{circle.name}</h2>
        <span className="shelf-caption">
          {circle.windowDays}d window · {circle.targetPoints}pt target
        </span>
      </header>
      {circle.blurb && <p className="shelf-blurb">{circle.blurb}</p>}
      <div className="shelf">
        <div className="shelf-plank" />
        <div className="shelf-pots">
          {sorted.length === 0 && <p className="shelf-empty">Nobody on this shelf yet.</p>}
          {sorted.map((person) => (
            <Pot
              key={person.id}
              species={person.species}
              seed={person.seed}
              stage={person.health.stage}
              name={person.name}
              personId={person.id}
              onClick={() => onWater(person.id)}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
