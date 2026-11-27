import { describe, expect, it } from 'vitest';
import {
  DEFAULT_HEALTH_SETTINGS,
  clamp,
  computeHealth,
  daysBetween,
  effectiveBaseTarget,
  effectiveWindowDays,
  isDormant,
  liveEvents,
} from './health.ts';
import type { TouchEvent } from './types.ts';

const NOW = new Date('2026-08-31T12:00:00Z');

function event(overrides: Partial<TouchEvent>): TouchEvent {
  return {
    seq: 1,
    personId: 'p1',
    circleId: 'c1',
    channelId: 'ch1',
    channelLabel: 'Text or DM',
    points: 2,
    occurredAt: '2026-08-30',
    loggedAt: '2026-08-30T10:00:00Z',
    reversesSeq: null,
    ...overrides,
  };
}

const OLD_PERSON = { windowDaysOverride: null, targetPointsOverride: null, pottedAt: '2020-01-01', dormantUntil: null };
const CIRCLE = { windowDays: 30, targetPoints: 20 };

describe('clamp', () => {
  it('bounds a value into range', () => {
    expect(clamp(5, 0, 10)).toBe(5);
    expect(clamp(-5, 0, 10)).toBe(0);
    expect(clamp(50, 0, 10)).toBe(10);
  });
});

describe('daysBetween', () => {
  it('counts whole days and never goes negative', () => {
    expect(daysBetween('2026-08-01', '2026-08-31')).toBe(30);
    expect(daysBetween('2026-08-31', '2026-08-01')).toBe(0);
    expect(daysBetween('2026-08-31', '2026-08-31')).toBe(0);
  });
});

describe('effectiveWindowDays / effectiveBaseTarget', () => {
  it('falls back to the circle default when there is no override', () => {
    expect(effectiveWindowDays({ windowDaysOverride: null }, CIRCLE)).toBe(30);
    expect(effectiveBaseTarget({ targetPointsOverride: null }, CIRCLE)).toBe(20);
  });
  it('prefers the per-person override', () => {
    expect(effectiveWindowDays({ windowDaysOverride: 14 }, CIRCLE)).toBe(14);
    expect(effectiveBaseTarget({ targetPointsOverride: 50 }, CIRCLE)).toBe(50);
  });
});

describe('isDormant', () => {
  it('is false with no dormantUntil', () => {
    expect(isDormant({ dormantUntil: null }, NOW)).toBe(false);
  });
  it('is true while dormantUntil is still in the future', () => {
    expect(isDormant({ dormantUntil: '2026-09-15' }, NOW)).toBe(true);
  });
  it('auto-wakes once dormantUntil has passed', () => {
    expect(isDormant({ dormantUntil: '2026-08-01' }, NOW)).toBe(false);
  });
  it('a far-future date reads as indefinite', () => {
    expect(isDormant({ dormantUntil: '9999-12-31' }, NOW)).toBe(true);
  });
});

describe('liveEvents', () => {
  it('excludes a reversed original and its reversal row, keeps everything else', () => {
    const events = [
      event({ seq: 1, points: 5 }),
      event({ seq: 2, points: -5, reversesSeq: 1 }),
      event({ seq: 3, points: 8 }),
    ];
    const live = liveEvents(events);
    expect(live.map((e) => e.seq)).toEqual([3]);
  });

  it('keeps unreversed events untouched', () => {
    const events = [event({ seq: 1 }), event({ seq: 2 })];
    expect(liveEvents(events).map((e) => e.seq)).toEqual([1, 2]);
  });
});

describe('computeHealth', () => {
  it('computes the ratio from live in-window points against the target', () => {
    const events = [event({ seq: 1, points: 14, occurredAt: '2026-08-20' })];
    const health = computeHealth(OLD_PERSON, CIRCLE, events, NOW);
    expect(health.earned).toBe(14);
    expect(health.effectiveTarget).toBe(20);
    expect(health.ratio).toBeCloseTo(0.7);
    expect(health.stage).toBe('healthy');
  });

  it('excludes events outside the rolling window', () => {
    const events = [
      event({ seq: 1, points: 100, occurredAt: '2026-01-01' }), // long expired
      event({ seq: 2, points: 5, occurredAt: '2026-08-25' }),
    ];
    const health = computeHealth(OLD_PERSON, CIRCLE, events, NOW);
    expect(health.earned).toBe(5);
  });

  it('excludes a reversed event from the earned total', () => {
    const events = [
      event({ seq: 1, points: 20, occurredAt: '2026-08-25' }),
      event({ seq: 2, points: -20, reversesSeq: 1, occurredAt: '2026-08-26' }),
    ];
    const health = computeHealth(OLD_PERSON, CIRCLE, events, NOW);
    expect(health.earned).toBe(0);
    expect(health.stage).toBe('wilting');
  });

  it('buckets into thriving/healthy/thirsty/wilting at the documented thresholds', () => {
    const at = (points: number) =>
      computeHealth(OLD_PERSON, CIRCLE, [event({ points, occurredAt: '2026-08-25' })], NOW).stage;
    expect(at(20)).toBe('thriving'); // ratio 1.0
    expect(at(12)).toBe('healthy'); // ratio 0.6
    expect(at(5)).toBe('thirsty'); // ratio 0.25
    expect(at(4)).toBe('wilting'); // ratio 0.2
    expect(at(0)).toBe('wilting');
  });

  it('shows just-potted for the first few days regardless of points earned', () => {
    const person = { ...OLD_PERSON, pottedAt: '2026-08-30' }; // 1 day ago
    const health = computeHealth(person, CIRCLE, [], NOW);
    expect(health.stage).toBe('just-potted');
  });

  it('ramps a new person\'s effective target in linearly, floored at rampFloor', () => {
    // 3 days into a 30-day/20-point circle: ramp = 3/30 = 0.1, floored to 0.2
    const person = { ...OLD_PERSON, pottedAt: '2026-08-28' };
    const health = computeHealth(person, CIRCLE, [], NOW);
    expect(health.effectiveTarget).toBeCloseTo(20 * DEFAULT_HEALTH_SETTINGS.rampFloor);
  });

  it('ramp reaches the full target once the person has been potted a full window', () => {
    const person = { ...OLD_PERSON, pottedAt: '2026-07-01' }; // well over 30 days
    const health = computeHealth(person, CIRCLE, [], NOW);
    expect(health.effectiveTarget).toBe(20);
  });

  it('dormant overrides every other stage', () => {
    const person = { ...OLD_PERSON, dormantUntil: '2026-12-01' };
    const health = computeHealth(person, CIRCLE, [], NOW);
    expect(health.stage).toBe('dormant');
  });

  it('reports daysSinceLastTouch from the most recent live event, null if none', () => {
    expect(computeHealth(OLD_PERSON, CIRCLE, [], NOW).daysSinceLastTouch).toBeNull();
    const events = [event({ seq: 1, occurredAt: '2026-08-20' }), event({ seq: 2, occurredAt: '2026-08-28' })];
    expect(computeHealth(OLD_PERSON, CIRCLE, events, NOW).daysSinceLastTouch).toBe(3);
  });

  it('respects per-person window and target overrides', () => {
    const person = { ...OLD_PERSON, windowDaysOverride: 7, targetPointsOverride: 5 };
    const events = [event({ points: 3, occurredAt: '2026-08-30' })];
    const health = computeHealth(person, CIRCLE, events, NOW);
    expect(health.windowDays).toBe(7);
    expect(health.targetPoints).toBe(5);
    expect(health.ratio).toBeCloseTo(0.6);
  });
});
