import { describe, expect, it } from 'vitest';
import { reachOutPrompt } from './prompts.ts';
import type { Channel, TouchEvent } from './types.ts';

const CHANNELS: Channel[] = [
  { id: 'text', label: 'Text or DM', glyph: '', points: 2, sortOrder: 0, active: true },
  { id: 'call', label: 'Phone call', glyph: '', points: 5, sortOrder: 1, active: true },
  { id: 'video', label: 'Video call', glyph: '', points: 6, sortOrder: 2, active: true },
  { id: 'visit', label: 'In-person visit', glyph: '', points: 12, sortOrder: 3, active: true },
  { id: 'trip', label: 'Stayed with them / trip', glyph: '', points: 20, sortOrder: 4, active: false },
];

function event(overrides: Partial<TouchEvent>): TouchEvent {
  return {
    seq: 1,
    personId: 'p1',
    circleId: 'c1',
    channelId: 'text',
    channelLabel: 'Text or DM',
    points: 2,
    occurredAt: '2026-08-20',
    loggedAt: '2026-08-20T10:00:00Z',
    reversesSeq: null,
    ...overrides,
  };
}

describe('reachOutPrompt', () => {
  it('returns null for healthy, thriving, dormant, and just-potted stages', () => {
    for (const stage of ['healthy', 'thriving', 'dormant', 'just-potted'] as const) {
      expect(reachOutPrompt('Kate', { stage, effectiveTarget: 10, earned: 2 }, CHANNELS, [])).toBeNull();
    }
  });

  it('names the cheapest channel that alone closes the gap', () => {
    const prompt = reachOutPrompt('Kate', { stage: 'thirsty', effectiveTarget: 5, earned: 0 }, CHANNELS, []);
    expect(prompt).toContain('phone call');
    expect(prompt).not.toContain('video call');
  });

  it('falls back to the biggest active channel when nothing alone closes the gap', () => {
    const prompt = reachOutPrompt('Kate', { stage: 'wilting', effectiveTarget: 100, earned: 0 }, CHANNELS, []);
    expect(prompt).toContain('in-person visit'); // biggest ACTIVE channel; trip is inactive
    expect(prompt).toContain('most of the way');
  });

  it('ignores inactive channels entirely', () => {
    const prompt = reachOutPrompt(
      'Kate',
      { stage: 'thirsty', effectiveTarget: 20, earned: 0 },
      CHANNELS,
      [],
    );
    // 20 is exactly the inactive "trip" channel's points; must not be suggested.
    expect(prompt).not.toContain('stayed with them');
  });

  it('adds a variety nudge when the last 3+ touches share one channel', () => {
    const events = [
      event({ seq: 1, occurredAt: '2026-06-01' }),
      event({ seq: 2, occurredAt: '2026-07-01' }),
      event({ seq: 3, occurredAt: '2026-08-01' }),
    ];
    const prompt = reachOutPrompt('Kate', { stage: 'thirsty', effectiveTarget: 5, earned: 0 }, CHANNELS, events);
    expect(prompt).toContain("You've only sent text or dm since");
  });

  it('omits the nudge when the recent channels vary', () => {
    const events = [
      event({ seq: 1, channelId: 'text', channelLabel: 'Text or DM', occurredAt: '2026-06-01' }),
      event({ seq: 2, channelId: 'call', channelLabel: 'Phone call', occurredAt: '2026-07-01' }),
      event({ seq: 3, channelId: 'text', channelLabel: 'Text or DM', occurredAt: '2026-08-01' }),
    ];
    const prompt = reachOutPrompt('Kate', { stage: 'thirsty', effectiveTarget: 5, earned: 0 }, CHANNELS, events);
    expect(prompt).not.toContain("you've only sent");
  });

  it('rounds the gap to a whole number of points, at least 1', () => {
    const prompt = reachOutPrompt('Kate', { stage: 'thirsty', effectiveTarget: 5.4, earned: 5.1 }, CHANNELS, []);
    expect(prompt).toMatch(/needs 1 more/);
  });
});
