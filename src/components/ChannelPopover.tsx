import type { Channel } from '../../shared/types.ts';

export interface ChannelPopoverProps {
  personName: string;
  channels: Channel[];
  onSelect: (channelId: string) => void;
  onClose: () => void;
  pending?: boolean;
}

/**
 * Logging has to take two seconds: tap a pot, tap a channel, done. No date
 * picker, no confirm dialog — backdating and reversal live on the person
 * page instead.
 */
export function ChannelPopover({ personName, channels, onSelect, onClose, pending }: ChannelPopoverProps) {
  return (
    <>
      <div className="popover-backdrop" onClick={onClose} />
      <div
        className="channel-popover"
        style={{ left: '50%', top: '50%', transform: 'translate(-50%, -50%)' }}
        role="dialog"
        aria-label={`Log a touch with ${personName}`}
      >
        <div style={{ width: '100%', fontSize: 13, color: 'var(--ink-dim)', marginBottom: 2 }}>
          How did you reach {personName}?
        </div>
        {channels
          .filter((c) => c.active)
          .map((c) => (
            <button
              key={c.id}
              type="button"
              className="channel-chip"
              disabled={pending}
              onClick={() => onSelect(c.id)}
            >
              <span className="glyph">{c.glyph}</span>
              {c.label}
              <span className="pts">+{c.points}</span>
            </button>
          ))}
      </div>
    </>
  );
}
