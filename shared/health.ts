// The rolling-window health math. Pure functions, no I/O, so client and
// server compute identical numbers and this is the one file most worth
// getting right before anything renders.

import type { Circle, Person, PersonHealth, PlantStage, TouchEvent } from './types.ts';

export interface HealthThresholds {
  /** Ratio at or above which a plant is thriving (in bloom). */
  thriving: number;
  /** Ratio at or above which a plant is healthy (green, upright). */
  healthy: number;
  /** Ratio at or above which a plant is merely thirsty rather than wilting. */
  thirsty: number;
}

export interface HealthSettings {
  thresholds: HealthThresholds;
  /**
   * A newly potted person's target ramps in linearly over their window
   * rather than starting at the full target on day one — clamped to this
   * floor so day zero doesn't read as an instant, meaningless 100%.
   */
  rampFloor: number;
  /** Days after potting during which a plant shows as a seedling, not judged. */
  justPottedDays: number;
}

export const DEFAULT_HEALTH_SETTINGS: HealthSettings = {
  thresholds: { thriving: 1, healthy: 0.6, thirsty: 0.25 },
  rampFloor: 0.2,
  justPottedDays: 3,
};

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** Whole days between two ISO date/datetime strings, `to` minus `from`, floored at 0. */
export function daysBetween(fromIso: string, toIso: string): number {
  const from = new Date(fromIso).getTime();
  const to = new Date(toIso).getTime();
  const days = Math.floor((to - from) / 86_400_000);
  return Math.max(0, days);
}

function isoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

/**
 * Events that count: not a reversal row itself, and not an original that has
 * since been reversed. Both members of a reversed pair are excluded entirely
 * rather than netted, so a mis-log leaves no trace in the health math — only
 * in the ledger, where it stays visible for the record.
 */
export function liveEvents(events: TouchEvent[]): TouchEvent[] {
  const reversedSeqs = new Set(
    events.filter((e) => e.reversesSeq !== null).map((e) => e.reversesSeq),
  );
  return events.filter((e) => e.reversesSeq === null && !reversedSeqs.has(e.seq));
}

export function effectiveWindowDays(
  person: Pick<Person, 'windowDaysOverride'>,
  circle: Pick<Circle, 'windowDays'>,
): number {
  return person.windowDaysOverride ?? circle.windowDays;
}

export function effectiveBaseTarget(
  person: Pick<Person, 'targetPointsOverride'>,
  circle: Pick<Circle, 'targetPoints'>,
): number {
  return person.targetPointsOverride ?? circle.targetPoints;
}

/** True while `dormantUntil` is set and still in the future — a far-future date reads as indefinite. */
export function isDormant(
  person: Pick<Person, 'dormantUntil'>,
  now: Date = new Date(),
): boolean {
  if (person.dormantUntil === null) return false;
  return new Date(person.dormantUntil).getTime() > now.getTime();
}

/**
 * Computes health for one person from their full live event history.
 * `events` should be every touch event for the person (any circle, any
 * time) — filtering to what's live and in-window happens in here.
 */
export function computeHealth(
  person: Pick<Person, 'windowDaysOverride' | 'targetPointsOverride' | 'pottedAt' | 'dormantUntil'>,
  circle: Pick<Circle, 'windowDays' | 'targetPoints'>,
  events: TouchEvent[],
  now: Date = new Date(),
  settings: HealthSettings = DEFAULT_HEALTH_SETTINGS,
): Omit<PersonHealth, 'personId'> {
  const windowDays = effectiveWindowDays(person, circle);
  const targetPoints = effectiveBaseTarget(person, circle);
  const daysSincePotted = daysBetween(person.pottedAt, now.toISOString());

  const ramp = clamp(windowDays > 0 ? daysSincePotted / windowDays : 1, settings.rampFloor, 1);
  const effectiveTarget = targetPoints * ramp;

  const live = liveEvents(events);
  const windowStartIso = isoDate(new Date(now.getTime() - windowDays * 86_400_000));
  const inWindow = live.filter((e) => e.occurredAt >= windowStartIso);
  const earned = inWindow.reduce((sum, e) => sum + e.points, 0);

  const lastTouch = live.reduce<string | null>(
    (latest, e) => (latest === null || e.occurredAt > latest ? e.occurredAt : latest),
    null,
  );
  const daysSinceLastTouch = lastTouch === null ? null : daysBetween(lastTouch, now.toISOString());

  const ratio = effectiveTarget > 0 ? earned / effectiveTarget : earned > 0 ? 1 : 0;

  let stage: PlantStage;
  if (isDormant(person, now)) {
    stage = 'dormant';
  } else if (daysSincePotted < settings.justPottedDays) {
    stage = 'just-potted';
  } else if (ratio >= settings.thresholds.thriving) {
    stage = 'thriving';
  } else if (ratio >= settings.thresholds.healthy) {
    stage = 'healthy';
  } else if (ratio >= settings.thresholds.thirsty) {
    stage = 'thirsty';
  } else {
    stage = 'wilting';
  }

  return {
    windowDays,
    targetPoints,
    effectiveTarget,
    earned,
    ratio,
    stage,
    daysSincePotted,
    daysSinceLastTouch,
  };
}
