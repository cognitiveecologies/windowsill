import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Pot } from '../greenhouse/Pot.tsx';
import { ChannelPopover } from '../components/ChannelPopover.tsx';
import { useLogTouch, useWatering, useWindowsillState } from '../lib/hooks.ts';

/** Everyone thirsty or wilting, neediest first, each with a reach-out prompt. */
export function WateringView() {
  const { data: people, isLoading, error } = useWatering();
  const { data: state } = useWindowsillState();
  const logTouch = useLogTouch();
  const [wateringPersonId, setWateringPersonId] = useState<string | null>(null);

  if (isLoading) return <p className="empty-note">Checking who needs you…</p>;
  if (error || !people) return <p className="empty-note">Couldn't load the watering list.</p>;

  const wateringPerson = people.find((p) => p.id === wateringPersonId) ?? null;

  return (
    <div>
      <h2 style={{ marginBottom: 12 }}>Watering list</h2>
      {people.length === 0 && <p className="empty-note">Nobody needs you right now — the whole greenhouse is happy.</p>}
      <div className="watering-list">
        {people.map((person) => (
          <div key={person.id} className="card watering-card">
            <Pot species={person.species} seed={person.seed} stage={person.health.stage} name="" size={56} />
            <div className="info">
              <div className="name">
                <Link to={`/person/${person.id}`}>{person.name}</Link>{' '}
                <span className={`stage-tag ${person.health.stage}`}>{person.health.stage}</span>
              </div>
              {person.prompt && <div className="prompt">{person.prompt}</div>}
            </div>
            <button type="button" className="primary" onClick={() => setWateringPersonId(person.id)}>
              Water
            </button>
          </div>
        ))}
      </div>

      {wateringPerson && state && (
        <ChannelPopover
          personName={wateringPerson.name}
          channels={state.channels}
          pending={logTouch.isPending}
          onClose={() => setWateringPersonId(null)}
          onSelect={(channelId) => {
            logTouch.mutate(
              { personId: wateringPerson.id, channelId },
              { onSuccess: () => setWateringPersonId(null) },
            );
          }}
        />
      )}
    </div>
  );
}
