import { getDb, plain, plainAll, newId, now, today, getNumericSetting } from './db.ts';
import { computeHealth, liveEvents, DEFAULT_HEALTH_SETTINGS, type HealthSettings } from '../shared/health.ts';
import { reachOutPrompt } from '../shared/prompts.ts';
import { SPECIES } from '../shared/types.ts';
import type {
  Circle,
  CircleWithPeople,
  Channel,
  GardenSummary,
  Person,
  PersonHealth,
  PersonWithHealth,
  Species,
  TouchEvent,
  WindowsillState,
} from '../shared/types.ts';

/**
 * All SQL and the health aggregation. Routes never touch SQL directly —
 * everything below is called from server/routes/*.ts.
 */

/* ---------------------------------------------------------------- *
 * Row shapes and mapping — camelCase in TS, snake_case in SQLite.
 * ---------------------------------------------------------------- */

interface CircleRow {
  id: string;
  name: string;
  blurb: string | null;
  window_days: number;
  target_points: number;
  half_width: number;
  sort_order: number;
  created_at: string;
  archived_at: string | null;
}

function circleFromRow(r: CircleRow): Circle {
  return {
    id: r.id,
    name: r.name,
    blurb: r.blurb,
    windowDays: r.window_days,
    targetPoints: r.target_points,
    halfWidth: r.half_width === 1,
    sortOrder: r.sort_order,
    createdAt: r.created_at,
    archivedAt: r.archived_at,
  };
}

interface PersonRow {
  id: string;
  circle_id: string;
  name: string;
  species: string;
  seed: number;
  window_days_override: number | null;
  target_points_override: number | null;
  dormant_until: string | null;
  dormant_reason: string | null;
  potted_at: string;
  sort_order: number;
  created_at: string;
  archived_at: string | null;
}

function personFromRow(r: PersonRow): Person {
  return {
    id: r.id,
    circleId: r.circle_id,
    name: r.name,
    species: r.species as Species,
    seed: r.seed,
    windowDaysOverride: r.window_days_override,
    targetPointsOverride: r.target_points_override,
    dormantUntil: r.dormant_until,
    dormantReason: r.dormant_reason,
    pottedAt: r.potted_at,
    sortOrder: r.sort_order,
    createdAt: r.created_at,
    archivedAt: r.archived_at,
  };
}

interface ChannelRow {
  id: string;
  label: string;
  glyph: string;
  points: number;
  sort_order: number;
  active: number;
}

function channelFromRow(r: ChannelRow): Channel {
  return {
    id: r.id,
    label: r.label,
    glyph: r.glyph,
    points: r.points,
    sortOrder: r.sort_order,
    active: r.active === 1,
  };
}

interface TouchEventRow {
  seq: number;
  person_id: string;
  circle_id: string;
  channel_id: string;
  channel_label: string;
  points: number;
  occurred_at: string;
  logged_at: string;
  reverses_seq: number | null;
}

function touchEventFromRow(r: TouchEventRow): TouchEvent {
  return {
    seq: r.seq,
    personId: r.person_id,
    circleId: r.circle_id,
    channelId: r.channel_id,
    channelLabel: r.channel_label,
    points: r.points,
    occurredAt: r.occurred_at,
    loggedAt: r.logged_at,
    reversesSeq: r.reverses_seq,
  };
}

function readHealthSettings(): HealthSettings {
  return {
    thresholds: {
      thriving: getNumericSetting('health.thriving', DEFAULT_HEALTH_SETTINGS.thresholds.thriving),
      healthy: getNumericSetting('health.healthy', DEFAULT_HEALTH_SETTINGS.thresholds.healthy),
      thirsty: getNumericSetting('health.thirsty', DEFAULT_HEALTH_SETTINGS.thresholds.thirsty),
    },
    rampFloor: getNumericSetting('health.rampFloor', DEFAULT_HEALTH_SETTINGS.rampFloor),
    justPottedDays: getNumericSetting('health.justPottedDays', DEFAULT_HEALTH_SETTINGS.justPottedDays),
  };
}

/* ---------------------------------------------------------------- *
 * Circles
 * ---------------------------------------------------------------- */

export function listCircles(includeArchived = false): Circle[] {
  const sql = includeArchived
    ? 'SELECT * FROM circles ORDER BY sort_order ASC'
    : 'SELECT * FROM circles WHERE archived_at IS NULL ORDER BY sort_order ASC';
  return plainAll<CircleRow>(getDb().prepare(sql).all()).map(circleFromRow);
}

export function getCircle(id: string): Circle | null {
  const row = getDb().prepare('SELECT * FROM circles WHERE id = ?').get(id);
  return row ? circleFromRow(plain<CircleRow>(row)) : null;
}

function nextCircleSortOrder(): number {
  const row = plain<{ n: number | null }>(getDb().prepare('SELECT MAX(sort_order) AS n FROM circles').get());
  return (row.n ?? -1) + 1;
}

export function createCircle(input: {
  name: string;
  blurb?: string | null;
  windowDays: number;
  targetPoints: number;
  halfWidth?: boolean;
}): Circle {
  const id = newId();
  getDb()
    .prepare(
      `INSERT INTO circles (id,name,blurb,window_days,target_points,half_width,sort_order,created_at)
       VALUES (?,?,?,?,?,?,?,?)`,
    )
    .run(
      id,
      input.name,
      input.blurb ?? null,
      input.windowDays,
      input.targetPoints,
      input.halfWidth ? 1 : 0,
      nextCircleSortOrder(),
      now(),
    );
  return getCircle(id)!;
}

export function updateCircle(
  id: string,
  patch: { name?: string; blurb?: string | null; windowDays?: number; targetPoints?: number; halfWidth?: boolean },
): Circle | null {
  const existing = getCircle(id);
  if (!existing) return null;
  const merged = { ...existing, ...patch };
  getDb()
    .prepare('UPDATE circles SET name = ?, blurb = ?, window_days = ?, target_points = ?, half_width = ? WHERE id = ?')
    .run(merged.name, merged.blurb, merged.windowDays, merged.targetPoints, merged.halfWidth ? 1 : 0, id);
  return getCircle(id);
}

export function reorderCircles(orderedIds: string[]): Circle[] {
  const stmt = getDb().prepare('UPDATE circles SET sort_order = ? WHERE id = ?');
  orderedIds.forEach((id, i) => stmt.run(i, id));
  return listCircles();
}

/* ---------------------------------------------------------------- *
 * People
 * ---------------------------------------------------------------- */

export function listPeople(circleId?: string, includeArchived = false): Person[] {
  const clauses: string[] = [];
  const params: string[] = [];
  if (circleId) {
    clauses.push('circle_id = ?');
    params.push(circleId);
  }
  if (!includeArchived) clauses.push('archived_at IS NULL');
  const where = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
  const rows = getDb()
    .prepare(`SELECT * FROM people ${where} ORDER BY sort_order ASC`)
    .all(...params);
  return plainAll<PersonRow>(rows).map(personFromRow);
}

export function getPerson(id: string): Person | null {
  const row = getDb().prepare('SELECT * FROM people WHERE id = ?').get(id);
  return row ? personFromRow(plain<PersonRow>(row)) : null;
}

function nextPersonSortOrder(circleId: string): number {
  const row = plain<{ n: number | null }>(
    getDb().prepare('SELECT MAX(sort_order) AS n FROM people WHERE circle_id = ?').get(circleId),
  );
  return (row.n ?? -1) + 1;
}

/** Round-robins species across everyone potted so far, so a fresh shelf looks varied. */
function nextSpecies(): Species {
  const row = plain<{ n: number }>(getDb().prepare('SELECT COUNT(*) AS n FROM people').get());
  return SPECIES[row.n % SPECIES.length]!;
}

export function createPerson(input: {
  circleId: string;
  name: string;
  species?: Species;
  windowDaysOverride?: number | null;
  targetPointsOverride?: number | null;
  pottedAt?: string;
}): Person {
  const id = newId();
  const species = input.species ?? nextSpecies();
  const seed = Math.floor(Math.random() * 1_000_000);
  getDb()
    .prepare(
      `INSERT INTO people
         (id,circle_id,name,species,seed,window_days_override,target_points_override,
          dormant_until,dormant_reason,potted_at,sort_order,created_at)
       VALUES (?,?,?,?,?,?,?,NULL,NULL,?,?,?)`,
    )
    .run(
      id,
      input.circleId,
      input.name,
      species,
      seed,
      input.windowDaysOverride ?? null,
      input.targetPointsOverride ?? null,
      input.pottedAt ?? today(),
      nextPersonSortOrder(input.circleId),
      now(),
    );
  return getPerson(id)!;
}

export function updatePerson(
  id: string,
  patch: {
    circleId?: string;
    name?: string;
    species?: Species;
    windowDaysOverride?: number | null;
    targetPointsOverride?: number | null;
  },
): Person | null {
  const existing = getPerson(id);
  if (!existing) return null;
  const merged = { ...existing, ...patch };
  getDb()
    .prepare(
      `UPDATE people
          SET circle_id = ?, name = ?, species = ?, window_days_override = ?, target_points_override = ?
        WHERE id = ?`,
    )
    .run(merged.circleId, merged.name, merged.species, merged.windowDaysOverride, merged.targetPointsOverride, id);
  return getPerson(id);
}

export function archivePerson(id: string): Person | null {
  if (!getPerson(id)) return null;
  getDb().prepare('UPDATE people SET archived_at = ? WHERE id = ?').run(now(), id);
  return getPerson(id);
}

export function setDormant(id: string, until: string, reason: string | null): Person | null {
  if (!getPerson(id)) return null;
  getDb().prepare('UPDATE people SET dormant_until = ?, dormant_reason = ? WHERE id = ?').run(until, reason, id);
  return getPerson(id);
}

export function clearDormant(id: string): Person | null {
  if (!getPerson(id)) return null;
  getDb().prepare('UPDATE people SET dormant_until = NULL, dormant_reason = NULL WHERE id = ?').run(id);
  return getPerson(id);
}

/* ---------------------------------------------------------------- *
 * Channels
 * ---------------------------------------------------------------- */

export function listChannels(activeOnly = false): Channel[] {
  const sql = activeOnly
    ? 'SELECT * FROM channels WHERE active = 1 ORDER BY sort_order ASC'
    : 'SELECT * FROM channels ORDER BY sort_order ASC';
  return plainAll<ChannelRow>(getDb().prepare(sql).all()).map(channelFromRow);
}

export function getChannel(id: string): Channel | null {
  const row = getDb().prepare('SELECT * FROM channels WHERE id = ?').get(id);
  return row ? channelFromRow(plain<ChannelRow>(row)) : null;
}

function nextChannelSortOrder(): number {
  const row = plain<{ n: number | null }>(getDb().prepare('SELECT MAX(sort_order) AS n FROM channels').get());
  return (row.n ?? -1) + 1;
}

export function createChannel(input: { label: string; glyph?: string; points: number }): Channel {
  const id = newId();
  getDb()
    .prepare('INSERT INTO channels (id,label,glyph,points,sort_order,active) VALUES (?,?,?,?,?,1)')
    .run(id, input.label, input.glyph ?? '', input.points, nextChannelSortOrder());
  return getChannel(id)!;
}

export function updateChannel(
  id: string,
  patch: { label?: string; glyph?: string; points?: number; active?: boolean },
): Channel | null {
  const existing = getChannel(id);
  if (!existing) return null;
  const merged = { ...existing, ...patch };
  getDb()
    .prepare('UPDATE channels SET label = ?, glyph = ?, points = ?, active = ? WHERE id = ?')
    .run(merged.label, merged.glyph, merged.points, merged.active ? 1 : 0, id);
  return getChannel(id);
}

/* ---------------------------------------------------------------- *
 * Touch events — the garden contract
 * ---------------------------------------------------------------- */

export function listTouchEventsForPerson(personId: string): TouchEvent[] {
  const rows = getDb()
    .prepare('SELECT * FROM touch_events WHERE person_id = ? ORDER BY seq ASC')
    .all(personId);
  return plainAll<TouchEventRow>(rows).map(touchEventFromRow);
}

export function getTouchEvent(seq: number): TouchEvent | null {
  const row = getDb().prepare('SELECT * FROM touch_events WHERE seq = ?').get(seq);
  return row ? touchEventFromRow(plain<TouchEventRow>(row)) : null;
}

export function logTouch(input: { personId: string; channelId: string; occurredAt?: string }): TouchEvent {
  const person = getPerson(input.personId);
  if (!person) throw new Error('No such person.');
  const channel = getChannel(input.channelId);
  if (!channel) throw new Error('No such channel.');

  const occurredAt = input.occurredAt ?? today();
  const result = getDb()
    .prepare(
      `INSERT INTO touch_events (person_id,circle_id,channel_id,channel_label,points,occurred_at,logged_at,reverses_seq)
       VALUES (?,?,?,?,?,?,?,NULL)`,
    )
    .run(person.id, person.circleId, channel.id, channel.label, channel.points, occurredAt, now());
  return getTouchEvent(Number(result.lastInsertRowid))!;
}

export function reverseTouch(seq: number): TouchEvent {
  const original = getTouchEvent(seq);
  if (!original) throw new Error('No such touch event.');
  if (original.reversesSeq !== null) throw new Error('Cannot reverse a reversal.');
  const already = getDb().prepare('SELECT 1 FROM touch_events WHERE reverses_seq = ?').get(seq);
  if (already) throw new Error('That touch has already been reversed.');

  const result = getDb()
    .prepare(
      `INSERT INTO touch_events (person_id,circle_id,channel_id,channel_label,points,occurred_at,logged_at,reverses_seq)
       VALUES (?,?,?,?,?,?,?,?)`,
    )
    .run(
      original.personId,
      original.circleId,
      original.channelId,
      original.channelLabel,
      -original.points,
      today(),
      now(),
      seq,
    );
  return getTouchEvent(Number(result.lastInsertRowid))!;
}

export function listEventsSince(since: number, limit: number): TouchEvent[] {
  const rows = getDb()
    .prepare('SELECT * FROM touch_events WHERE seq > ? ORDER BY seq ASC LIMIT ?')
    .all(since, limit);
  return plainAll<TouchEventRow>(rows).map(touchEventFromRow);
}

export function getGardenSummary(): GardenSummary {
  const totals = plain<{ totalEvents: number; totalPoints: number | null; latestSeq: number | null }>(
    getDb()
      .prepare('SELECT COUNT(*) AS totalEvents, SUM(points) AS totalPoints, MAX(seq) AS latestSeq FROM touch_events')
      .get(),
  );
  const peopleCount = plain<{ n: number }>(
    getDb().prepare('SELECT COUNT(*) AS n FROM people WHERE archived_at IS NULL').get(),
  ).n;
  const circleCount = plain<{ n: number }>(
    getDb().prepare('SELECT COUNT(*) AS n FROM circles WHERE archived_at IS NULL').get(),
  ).n;
  return {
    totalEvents: totals.totalEvents,
    totalPoints: totals.totalPoints ?? 0,
    peopleCount,
    circleCount,
    latestSeq: totals.latestSeq ?? 0,
  };
}

/* ---------------------------------------------------------------- *
 * Health aggregation — the whole point of the app
 * ---------------------------------------------------------------- */

function withHealthAndPrompt(
  person: Person,
  circle: Circle,
  channels: Channel[],
  settings: HealthSettings,
  asOf: Date,
): PersonWithHealth {
  const events = listTouchEventsForPerson(person.id);
  const core = computeHealth(person, circle, events, asOf, settings);
  const health: PersonHealth = { personId: person.id, ...core };
  const prompt = reachOutPrompt(person.name, health, channels, liveEvents(events));
  return { ...person, health, prompt };
}

/** One request that powers the whole greenhouse. */
export function getState(): WindowsillState {
  const settings = readHealthSettings();
  const channels = listChannels();
  const asOf = new Date();
  const circles: CircleWithPeople[] = listCircles().map((circle) => ({
    ...circle,
    people: listPeople(circle.id).map((person) => withHealthAndPrompt(person, circle, channels, settings, asOf)),
  }));
  return { circles, channels };
}

export interface PersonDetail {
  person: PersonWithHealth;
  events: TouchEvent[];
}

export function getPersonDetail(id: string): PersonDetail | null {
  const person = getPerson(id);
  if (!person) return null;
  const circle = getCircle(person.circleId);
  if (!circle) return null;
  const settings = readHealthSettings();
  const channels = listChannels();
  const withHealth = withHealthAndPrompt(person, circle, channels, settings, new Date());
  return { person: withHealth, events: listTouchEventsForPerson(id).reverse() };
}

/** Everyone thirsty or wilting, neediest (lowest health ratio) first. */
export function getWatering(): PersonWithHealth[] {
  const state = getState();
  return state.circles
    .flatMap((c) => c.people)
    .filter((p) => p.health.stage === 'thirsty' || p.health.stage === 'wilting')
    .sort((a, b) => a.health.ratio - b.health.ratio);
}
