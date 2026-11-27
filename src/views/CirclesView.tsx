import { useState } from 'react';
import { SPECIES } from '../../shared/types.ts';
import {
  useCreateCircle,
  useCreatePerson,
  useReorderCircles,
  useUpdateCircle,
  useWindowsillState,
} from '../lib/hooks.ts';

function NewCircleForm() {
  const createCircle = useCreateCircle();
  const [name, setName] = useState('');
  const [windowDays, setWindowDays] = useState('30');
  const [targetPoints, setTargetPoints] = useState('15');

  return (
    <div className="card" style={{ marginBottom: 16 }}>
      <h3 style={{ marginBottom: 8 }}>New circle</h3>
      <div className="field-row">
        <div className="field">
          <label>Name</label>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Old Friends" />
        </div>
        <div className="field">
          <label>Window (days)</label>
          <input type="number" min={1} value={windowDays} onChange={(e) => setWindowDays(e.target.value)} />
        </div>
        <div className="field">
          <label>Target (points)</label>
          <input type="number" min={1} value={targetPoints} onChange={(e) => setTargetPoints(e.target.value)} />
        </div>
        <button
          type="button"
          className="primary"
          disabled={!name || createCircle.isPending}
          onClick={() => {
            createCircle.mutate(
              { name, windowDays: Number(windowDays), targetPoints: Number(targetPoints) },
              { onSuccess: () => setName('') },
            );
          }}
        >
          Add circle
        </button>
      </div>
    </div>
  );
}

function AddPersonForm({ circleId }: { circleId: string }) {
  const createPerson = useCreatePerson();
  const [name, setName] = useState('');
  const [species, setSpecies] = useState('');

  return (
    <div className="field-row" style={{ marginTop: 8 }}>
      <div className="field">
        <input
          placeholder="Add a person…"
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && name) {
              createPerson.mutate(
                { circleId, name, species: species ? (species as (typeof SPECIES)[number]) : undefined },
                { onSuccess: () => setName('') },
              );
            }
          }}
        />
      </div>
      <div className="field">
        <select value={species} onChange={(e) => setSpecies(e.target.value)}>
          <option value="">Random species</option>
          {SPECIES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>
      <button
        type="button"
        disabled={!name || createPerson.isPending}
        onClick={() => {
          createPerson.mutate(
            { circleId, name, species: species ? (species as (typeof SPECIES)[number]) : undefined },
            { onSuccess: () => setName('') },
          );
        }}
      >
        Pot them
      </button>
    </div>
  );
}

function CircleCard({
  circle,
  index,
  count,
  onMove,
}: {
  circle: NonNullable<ReturnType<typeof useWindowsillState>['data']>['circles'][number];
  index: number;
  count: number;
  onMove: (from: number, to: number) => void;
}) {
  const updateCircle = useUpdateCircle();
  const [name, setName] = useState(circle.name);
  const [blurb, setBlurb] = useState(circle.blurb ?? '');
  const [windowDays, setWindowDays] = useState(String(circle.windowDays));
  const [targetPoints, setTargetPoints] = useState(String(circle.targetPoints));
  const [halfWidth, setHalfWidth] = useState(circle.halfWidth);

  const dirty =
    name !== circle.name ||
    blurb !== (circle.blurb ?? '') ||
    windowDays !== String(circle.windowDays) ||
    targetPoints !== String(circle.targetPoints) ||
    halfWidth !== circle.halfWidth;

  return (
    <div className="card" style={{ marginBottom: 14 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
        <h3>{circle.name}</h3>
        <div style={{ display: 'flex', gap: 4 }}>
          <button type="button" className="quiet" disabled={index === 0} onClick={() => onMove(index, index - 1)}>
            ↑
          </button>
          <button
            type="button"
            className="quiet"
            disabled={index === count - 1}
            onClick={() => onMove(index, index + 1)}
          >
            ↓
          </button>
        </div>
      </div>
      <div className="field-row" style={{ marginTop: 8 }}>
        <div className="field">
          <label>Name</label>
          <input value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div className="field">
          <label>Blurb</label>
          <input value={blurb} onChange={(e) => setBlurb(e.target.value)} />
        </div>
        <div className="field">
          <label>Window (days)</label>
          <input type="number" min={1} value={windowDays} onChange={(e) => setWindowDays(e.target.value)} />
        </div>
        <div className="field">
          <label>Target (points)</label>
          <input type="number" min={1} value={targetPoints} onChange={(e) => setTargetPoints(e.target.value)} />
        </div>
        <div className="field">
          <label>&nbsp;</label>
          <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 400 }}>
            <input type="checkbox" checked={halfWidth} onChange={(e) => setHalfWidth(e.target.checked)} />
            Half width
          </label>
        </div>
        {dirty && (
          <button
            type="button"
            className="primary"
            onClick={() =>
              updateCircle.mutate({
                id: circle.id,
                name,
                blurb: blurb || null,
                windowDays: Number(windowDays),
                targetPoints: Number(targetPoints),
                halfWidth,
              })
            }
          >
            Save
          </button>
        )}
      </div>
      <p className="empty-note" style={{ margin: '6px 0 0' }}>
        {circle.people.length} {circle.people.length === 1 ? 'person' : 'people'} on this shelf
      </p>
      <AddPersonForm circleId={circle.id} />
    </div>
  );
}

/** Add and tune circles — the shelves themselves. */
export function CirclesView() {
  const { data, isLoading, error } = useWindowsillState();
  const reorderCircles = useReorderCircles();

  if (isLoading) return <p className="empty-note">Loading…</p>;
  if (error || !data) return <p className="empty-note">Couldn't load circles.</p>;

  function move(from: number, to: number) {
    if (!data) return;
    const ids = data.circles.map((c) => c.id);
    const [moved] = ids.splice(from, 1);
    ids.splice(to, 0, moved!);
    reorderCircles.mutate(ids);
  }

  return (
    <div>
      <h2 style={{ marginBottom: 12 }}>Circles</h2>
      <NewCircleForm />
      {data.circles.map((circle, i) => (
        <CircleCard key={circle.id} circle={circle} index={i} count={data.circles.length} onMove={move} />
      ))}
    </div>
  );
}
