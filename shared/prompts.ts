// Reach-out prompts. Deterministic and rules-based — no AI, no key required.
// For a thirsty or wilting person, name the cheapest channel that closes
// their point gap, or failing that the biggest available, and add a variety
// nudge if the last few touches were all the same channel.

import type { Channel, PersonHealth, TouchEvent } from './types.ts';

function formatPoints(n: number): number {
  return Math.max(1, Math.round(n));
}

interface Streak {
  channelLabel: string;
  since: string;
}

/** Looks at the most recent live events (any order) for a run of 3+ sharing one channel. */
function sameChannelStreak(recentEvents: TouchEvent[]): Streak | null {
  if (recentEvents.length < 3) return null;
  const sorted = [...recentEvents].sort((a, b) => b.occurredAt.localeCompare(a.occurredAt));
  const first = sorted[0]!;
  if (sorted[1]!.channelId !== first.channelId || sorted[2]!.channelId !== first.channelId) return null;

  let streakEnd = 2;
  while (streakEnd + 1 < sorted.length && sorted[streakEnd + 1]!.channelId === first.channelId) {
    streakEnd++;
  }
  return { channelLabel: first.channelLabel, since: sorted[streakEnd]!.occurredAt };
}

/**
 * One sentence for a thirsty/wilting person, or null for everyone else
 * (healthy, thriving, dormant, just-potted all get no prompt).
 */
export function reachOutPrompt(
  personName: string,
  health: Pick<PersonHealth, 'stage' | 'effectiveTarget' | 'earned'>,
  channels: Pick<Channel, 'id' | 'label' | 'points' | 'active'>[],
  recentEvents: TouchEvent[],
): string | null {
  if (health.stage !== 'thirsty' && health.stage !== 'wilting') return null;

  const gap = health.effectiveTarget - health.earned;
  if (gap <= 0) return null;

  const active = channels.filter((c) => c.active);
  const closers = active.filter((c) => c.points >= gap).sort((a, b) => a.points - b.points);

  let sentence: string;
  if (closers.length > 0) {
    sentence = `${personName} needs ${formatPoints(gap)} more this window — a ${closers[0]!.label.toLowerCase()} would close it.`;
  } else if (active.length > 0) {
    const biggest = [...active].sort((a, b) => b.points - a.points)[0]!;
    sentence = `${personName} needs ${formatPoints(gap)} more this window — a ${biggest.label.toLowerCase()} would get you most of the way there.`;
  } else {
    sentence = `${personName} needs ${formatPoints(gap)} more this window.`;
  }

  const streak = sameChannelStreak(recentEvents);
  if (streak) {
    const since = new Date(streak.since).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
    sentence += ` You've only sent ${streak.channelLabel.toLowerCase()} since ${since}.`;
  }

  return sentence;
}
