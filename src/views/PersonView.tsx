import { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { LEGACY_SPECIES, SPECIES, type Species } from '../../shared/types.ts';
import { Pot } from '../greenhouse/Pot.tsx';
import { ChannelPopover } from '../components/ChannelPopover.tsx';
import {
  useArchivePerson,
  useClearDormant,
  useLogTouch,
  usePersonDetail,
  useReverseTouch,
  useSetDormant,
  useUpdatePerson,
  useWindowsillState,
} from '../lib/hooks.ts';

function fmtDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
}

export function PersonView() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { data: detail, isLoading, error } = usePersonDetail(id);
  const { data: state } = useWindowsillState();
  const logTouch = useLogTouch();
  const reverseTouch = useReverseTouch();
  const setDormant = useSetDormant();
  const clearDormant = useClearDormant();
  const updatePerson = useUpdatePerson();
  const archivePerson = useArchivePerson();

  const [showLog, setShowLog] = useState(false);
  const [showDormantForm, setShowDormantForm] = useState(false);
  const [dormantUntil, setDormantUntil] = useState('');
  const [dormantReason, setDormantReason] = useState('');
  const [windowOverride, setWindowOverride] = useState('');
  const [targetOverride, setTargetOverride] = useState('');
  const [overridesTouched, setOverridesTouched] = useState(false);
  const [speciesValue, setSpeciesValue] = useState('');
  const [speciesTouched, setSpeciesTouched] = useState(false);

  if (isLoading) return <p className="empty-note">Loading…</p>;
  if (error || !detail) return <p className="empty-note">Couldn't find that person.</p>;

  const { person, events } = detail;
  const h = person.health;
  const pct = Math.min(100, Math.round(h.ratio * 100));

  const windowValue = overridesTouched ? windowOverride : String(person.windowDaysOverride ?? '');
  const targetValue = overridesTouched ? targetOverride : String(person.targetPointsOverride ?? '');
  const speciesSelectValue = speciesTouched ? speciesValue : person.species;

  return (
    <div>
      <button type="button" className="quiet" onClick={() => navigate('/')}>
        ← Back to the greenhouse
      </button>

      <div className="card" style={{ marginTop: 12 }}>
        <div className="person-header">
          <div className="big-pot">
            <Pot species={person.species} seed={person.seed} stage={h.stage} name="" size={140} />
          </div>
          <div>
            <h2 style={{ fontSize: 22 }}>{person.name}</h2>
            <p className="empty-note" style={{ margin: '4px 0' }}>
              {h.stage === 'dormant'
                ? `Asleep${person.dormantUntil ? ` until ${fmtDate(person.dormantUntil)}` : ''}${person.dormantReason ? ` — ${person.dormantReason}` : ''}`
                : h.stage === 'just-potted'
                  ? 'Just potted — settling in.'
                  : `${h.earned} of ${Math.round(h.effectiveTarget)} points this window`}
            </p>
            {person.prompt && <p style={{ color: 'var(--ink-dim)', fontSize: 13.5 }}>{person.prompt}</p>}
            <div style={{ display: 'flex', gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
              <button type="button" className="primary" onClick={() => setShowLog(true)}>
                Log a touch
              </button>
              {h.stage === 'dormant' ? (
                <button type="button" onClick={() => clearDormant.mutate(person.id)}>
                  Wake up
                </button>
              ) : (
                <button type="button" onClick={() => setShowDormantForm((v) => !v)}>
                  Set dormant
                </button>
              )}
              <button
                type="button"
                className="quiet"
                onClick={() => {
                  if (confirm(`Archive ${person.name}? They'll leave the greenhouse.`)) {
                    archivePerson.mutate(person.id, { onSuccess: () => navigate('/') });
                  }
                }}
              >
                Archive
              </button>
            </div>

            {showDormantForm && (
              <div className="field-row" style={{ marginTop: 10 }}>
                <div className="field">
                  <label>Dormant until</label>
                  <input type="date" value={dormantUntil} onChange={(e) => setDormantUntil(e.target.value)} />
                </div>
                <div className="field">
                  <label>Reason (optional)</label>
                  <input
                    type="text"
                    placeholder="travel, a hard season…"
                    value={dormantReason}
                    onChange={(e) => setDormantReason(e.target.value)}
                  />
                </div>
                <button
                  type="button"
                  className="primary"
                  disabled={!dormantUntil}
                  onClick={() => {
                    setDormant.mutate(
                      { id: person.id, until: dormantUntil, reason: dormantReason || null },
                      { onSuccess: () => setShowDormantForm(false) },
                    );
                  }}
                >
                  Save
                </button>
              </div>
            )}
          </div>
        </div>

        <div className="health-bar-track">
          <div
            className={`health-bar-fill ${h.stage === 'thirsty' || h.stage === 'wilting' ? h.stage : ''}`}
            style={{ width: `${pct}%` }}
          />
        </div>

        <div className="person-stats">
          <div className="stat">
            <div className="label">Health</div>
            <div className="value">{pct}%</div>
          </div>
          <div className="stat">
            <div className="label">Window</div>
            <div className="value">{h.windowDays}d</div>
          </div>
          <div className="stat">
            <div className="label">Target</div>
            <div className="value">{h.targetPoints}pt</div>
          </div>
          <div className="stat">
            <div className="label">Last touch</div>
            <div className="value">{h.daysSinceLastTouch === null ? '—' : `${h.daysSinceLastTouch}d ago`}</div>
          </div>
        </div>

        <details style={{ marginTop: 6 }}>
          <summary style={{ cursor: 'pointer', color: 'var(--ink-dim)', fontSize: 13 }}>
            Override this person's window and target
          </summary>
          <div className="field-row" style={{ marginTop: 8 }}>
            <div className="field">
              <label>Window (days)</label>
              <input
                type="number"
                min={1}
                placeholder="circle default"
                value={windowValue}
                onChange={(e) => {
                  setOverridesTouched(true);
                  setWindowOverride(e.target.value);
                  if (!overridesTouched) setTargetOverride(String(person.targetPointsOverride ?? ''));
                }}
              />
            </div>
            <div className="field">
              <label>Target (points)</label>
              <input
                type="number"
                min={1}
                placeholder="circle default"
                value={targetValue}
                onChange={(e) => {
                  setOverridesTouched(true);
                  setTargetOverride(e.target.value);
                  if (!overridesTouched) setWindowOverride(String(person.windowDaysOverride ?? ''));
                }}
              />
            </div>
            <button
              type="button"
              onClick={() => {
                updatePerson.mutate({
                  id: person.id,
                  windowDaysOverride: windowValue ? Number(windowValue) : null,
                  targetPointsOverride: targetValue ? Number(targetValue) : null,
                });
                setOverridesTouched(false);
              }}
            >
              Save
            </button>
          </div>
        </details>

        <details style={{ marginTop: 6 }}>
          <summary style={{ cursor: 'pointer', color: 'var(--ink-dim)', fontSize: 13 }}>
            Change species
          </summary>
          <div className="field-row" style={{ marginTop: 8 }}>
            <div className="field">
              <label>Species</label>
              <select
                value={speciesSelectValue}
                onChange={(e) => {
                  setSpeciesTouched(true);
                  setSpeciesValue(e.target.value);
                }}
              >
                <optgroup label="Painted">
                  {SPECIES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </optgroup>
                <optgroup label="Legacy (procedural, no artwork)">
                  {LEGACY_SPECIES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </optgroup>
              </select>
            </div>
            <button
              type="button"
              className="primary"
              disabled={speciesSelectValue === person.species}
              onClick={() => {
                updatePerson.mutate(
                  { id: person.id, species: speciesSelectValue as Species },
                  { onSuccess: () => setSpeciesTouched(false) },
                );
              }}
            >
              Save
            </button>
          </div>
        </details>
      </div>

      <div className="card" style={{ marginTop: 16 }}>
        <h3 style={{ marginBottom: 6 }}>Ledger</h3>
        {events.length === 0 && <p className="empty-note">No touches logged yet.</p>}
        <div className="ledger">
          {events.map((event) => {
            const isReversal = event.reversesSeq !== null;
            const wasReversed = events.some((e) => e.reversesSeq === event.seq);
            return (
              <div key={event.seq} className={`ledger-row${wasReversed ? ' reversed' : ''}`}>
                <span className="date">{fmtDate(event.occurredAt)}</span>
                <span className="label">
                  {isReversal ? `Undid: ${event.channelLabel}` : event.channelLabel}
                </span>
                <span className="points">{event.points > 0 ? `+${event.points}` : event.points}</span>
                {!isReversal && !wasReversed && (
                  <button
                    type="button"
                    className="quiet"
                    onClick={() => {
                      if (confirm('Reverse this touch? It stays in the ledger but no longer counts.')) {
                        reverseTouch.mutate(event.seq);
                      }
                    }}
                  >
                    Undo
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {showLog && state && (
        <ChannelPopover
          personName={person.name}
          channels={state.channels}
          pending={logTouch.isPending}
          onClose={() => setShowLog(false)}
          onSelect={(channelId) => {
            logTouch.mutate({ personId: person.id, channelId }, { onSuccess: () => setShowLog(false) });
          }}
        />
      )}
    </div>
  );
}
