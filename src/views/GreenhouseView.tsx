import { useState } from 'react';
import type { CircleWithPeople } from '../../shared/types.ts';
import { Shelf } from '../greenhouse/Shelf.tsx';
import { ChannelPopover } from '../components/ChannelPopover.tsx';
import { useLogTouch, useWindowsillState } from '../lib/hooks.ts';

/** Pairs up consecutive half-width circles so they can share a row; a
 * half-width circle with no half-width neighbor just gets a row to itself. */
function groupCircles(circles: CircleWithPeople[]): CircleWithPeople[][] {
  const rows: CircleWithPeople[][] = [];
  for (const circle of circles) {
    const lastRow = rows[rows.length - 1];
    if (circle.halfWidth && lastRow?.length === 1 && lastRow[0]!.halfWidth) {
      lastRow.push(circle);
    } else {
      rows.push([circle]);
    }
  }
  return rows;
}

/** The shelves — one per circle, everyone potted on it, thirstiest leftmost. */
export function GreenhouseView() {
  const { data, isLoading, error } = useWindowsillState();
  const logTouch = useLogTouch();
  const [wateringPersonId, setWateringPersonId] = useState<string | null>(null);

  if (isLoading) return <p className="empty-note">Loading the greenhouse…</p>;
  if (error || !data) return <p className="empty-note">Couldn't load the greenhouse.</p>;

  const wateringPerson = data.circles.flatMap((c) => c.people).find((p) => p.id === wateringPersonId) ?? null;

  return (
    <div>
      {groupCircles(data.circles).map((row) =>
        row.length === 1 ? (
          <Shelf key={row[0]!.id} circle={row[0]!} onWater={setWateringPersonId} />
        ) : (
          <div className="shelf-row" key={row.map((c) => c.id).join('-')}>
            {row.map((circle) => (
              <Shelf key={circle.id} circle={circle} onWater={setWateringPersonId} />
            ))}
          </div>
        ),
      )}

      {wateringPerson && (
        <ChannelPopover
          personName={wateringPerson.name}
          channels={data.channels}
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
