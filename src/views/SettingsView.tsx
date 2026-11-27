import { useState } from 'react';
import { useCreateChannel, useSettings, useUpdateChannel, useUpdateSettings, useWindowsillState } from '../lib/hooks.ts';

function ChannelRow({ channel }: { channel: NonNullable<ReturnType<typeof useWindowsillState>['data']>['channels'][number] }) {
  const updateChannel = useUpdateChannel();
  const [label, setLabel] = useState(channel.label);
  const [glyph, setGlyph] = useState(channel.glyph);
  const [points, setPoints] = useState(String(channel.points));

  const dirty = label !== channel.label || glyph !== channel.glyph || points !== String(channel.points);

  return (
    <div className="field-row" style={{ alignItems: 'flex-end' }}>
      <div className="field" style={{ maxWidth: 70 }}>
        <label>Glyph</label>
        <input value={glyph} onChange={(e) => setGlyph(e.target.value)} />
      </div>
      <div className="field">
        <label>Label</label>
        <input value={label} onChange={(e) => setLabel(e.target.value)} />
      </div>
      <div className="field" style={{ maxWidth: 90 }}>
        <label>Points</label>
        <input type="number" min={0} value={points} onChange={(e) => setPoints(e.target.value)} />
      </div>
      <label style={{ display: 'flex', alignItems: 'center', gap: 4, marginBottom: 8 }}>
        <input
          type="checkbox"
          checked={channel.active}
          onChange={(e) => updateChannel.mutate({ id: channel.id, active: e.target.checked })}
        />
        active
      </label>
      {dirty && (
        <button
          type="button"
          onClick={() => updateChannel.mutate({ id: channel.id, label, glyph, points: Number(points) })}
        >
          Save
        </button>
      )}
    </div>
  );
}

function NewChannelForm() {
  const createChannel = useCreateChannel();
  const [label, setLabel] = useState('');
  const [glyph, setGlyph] = useState('');
  const [points, setPoints] = useState('2');

  return (
    <div className="field-row">
      <div className="field" style={{ maxWidth: 70 }}>
        <label>Glyph</label>
        <input value={glyph} onChange={(e) => setGlyph(e.target.value)} placeholder="✨" />
      </div>
      <div className="field">
        <label>New channel</label>
        <input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="e.g. Shared a playlist" />
      </div>
      <div className="field" style={{ maxWidth: 90 }}>
        <label>Points</label>
        <input type="number" min={0} value={points} onChange={(e) => setPoints(e.target.value)} />
      </div>
      <button
        type="button"
        className="primary"
        disabled={!label}
        onClick={() => createChannel.mutate({ label, glyph, points: Number(points) }, { onSuccess: () => setLabel('') })}
      >
        Add
      </button>
    </div>
  );
}

function HealthThresholds() {
  const { data: settings } = useSettings();
  const updateSettings = useUpdateSettings();
  if (!settings) return null;

  const keys: { key: string; label: string; hint: string }[] = [
    { key: 'health.thriving', label: 'Thriving at', hint: 'ratio, e.g. 1 = 100% of target' },
    { key: 'health.healthy', label: 'Healthy at', hint: 'e.g. 0.6' },
    { key: 'health.thirsty', label: 'Thirsty at', hint: 'below this is wilting, e.g. 0.25' },
    { key: 'health.rampFloor', label: 'New-plant ramp floor', hint: 'e.g. 0.2' },
    { key: 'health.justPottedDays', label: 'Just-potted days', hint: 'e.g. 3' },
  ];

  return (
    <div className="settings-grid">
      {keys.map(({ key, label, hint }) => (
        <div className="field" key={key}>
          <label>
            {label} <span style={{ color: 'var(--ink-faint)' }}>({hint})</span>
          </label>
          <input
            type="number"
            step="0.01"
            defaultValue={settings[key] ?? ''}
            onBlur={(e) => {
              if (e.target.value && e.target.value !== settings[key]) {
                updateSettings.mutate({ [key]: e.target.value });
              }
            }}
          />
        </div>
      ))}
    </div>
  );
}

/** Channel points, health thresholds, backup. */
export function SettingsView() {
  const { data } = useWindowsillState();

  return (
    <div>
      <h2 style={{ marginBottom: 12 }}>Settings</h2>

      <div className="card" style={{ marginBottom: 16 }}>
        <h3 style={{ marginBottom: 8 }}>Channels &amp; points</h3>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          {data?.channels.map((c) => <ChannelRow key={c.id} channel={c} />)}
        </div>
        <hr style={{ border: 'none', borderTop: '1px solid var(--rule)', margin: '10px 0' }} />
        <NewChannelForm />
      </div>

      <div className="card" style={{ marginBottom: 16 }}>
        <h3 style={{ marginBottom: 8 }}>Health thresholds</h3>
        <HealthThresholds />
      </div>

      <div className="card" style={{ marginTop: 16 }}>
        <h3 style={{ marginBottom: 6 }}>Backup</h3>
        <p className="empty-note">
          Run <code>npm run backup</code> from the project folder for a live SQLite snapshot into{' '}
          <code>backups/</code> (keeps the newest 30).
        </p>
      </div>
    </div>
  );
}
