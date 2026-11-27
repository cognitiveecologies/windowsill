import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * The only file that touches SQLite directly.
 *
 * Uses Node's built-in `node:sqlite` rather than a native npm package: no
 * compilation step, nothing that breaks on a fresh install or a Node upgrade.
 * Everything below is plain SQL, so swapping the driver would mean rewriting
 * this file and nothing else.
 */

const HERE = dirname(fileURLToPath(import.meta.url));
export const DATA_DIR = resolve(HERE, '..', 'data');

let db: DatabaseSync;

export function getDb(): DatabaseSync {
  if (!db) throw new Error('Database not open. Call openDb() first.');
  return db;
}

export function openDb(file?: string): DatabaseSync {
  // WINDOWSILL_DB exists so a throwaway database can be pointed at for a
  // smoke test without touching the real one.
  const path = file ?? process.env.WINDOWSILL_DB ?? resolve(DATA_DIR, 'windowsill.db');
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });

  db = new DatabaseSync(path);
  // WAL keeps reads fast and survives an ungraceful shutdown; FULL sync means
  // a logged touch is on disk before the request returns.
  if (path !== ':memory:') db.exec('PRAGMA journal_mode = WAL');
  db.exec('PRAGMA synchronous = FULL');
  db.exec('PRAGMA foreign_keys = ON');

  migrate(db);
  return db;
}

export function closeDb(): void {
  if (db) {
    db.close();
    db = undefined as unknown as DatabaseSync;
  }
}

/** Ordered, append-only. Never edit a migration that has shipped — add a new one. */
const MIGRATIONS: { name: string; sql: string }[] = [
  {
    name: '001_initial',
    sql: `
      CREATE TABLE circles (
        id            TEXT PRIMARY KEY,
        name          TEXT NOT NULL,
        blurb         TEXT,
        window_days   INTEGER NOT NULL,
        target_points INTEGER NOT NULL,
        sort_order    REAL NOT NULL,
        created_at    TEXT NOT NULL,
        archived_at   TEXT
      );

      CREATE TABLE people (
        id                     TEXT PRIMARY KEY,
        circle_id              TEXT NOT NULL REFERENCES circles(id) ON DELETE CASCADE,
        name                   TEXT NOT NULL,
        species                TEXT NOT NULL,
        seed                   INTEGER NOT NULL,
        window_days_override   INTEGER,
        target_points_override INTEGER,
        dormant_until          TEXT,
        dormant_reason         TEXT,
        potted_at              TEXT NOT NULL,
        sort_order             REAL NOT NULL,
        created_at             TEXT NOT NULL,
        archived_at            TEXT
      );
      CREATE INDEX idx_people_circle ON people(circle_id, archived_at);

      -- The editable vocabulary of ways to keep in touch, each worth points.
      CREATE TABLE channels (
        id         TEXT PRIMARY KEY,
        label      TEXT NOT NULL,
        glyph      TEXT NOT NULL DEFAULT '',
        points     INTEGER NOT NULL,
        sort_order REAL NOT NULL,
        active     INTEGER NOT NULL DEFAULT 1
      );

      -- The touch ledger, and the garden feed. Append-only: rows are never
      -- updated or deleted, so \`seq\` is a cursor that can always be replayed
      -- from any point. Undoing a touch writes a compensating row that points
      -- back at the original via reverses_seq, refunding exactly what the
      -- original awarded. channel_label/points are frozen at write time so
      -- retuning the points table later never rewrites history.
      CREATE TABLE touch_events (
        seq           INTEGER PRIMARY KEY AUTOINCREMENT,
        person_id     TEXT NOT NULL REFERENCES people(id) ON DELETE CASCADE,
        circle_id     TEXT NOT NULL REFERENCES circles(id) ON DELETE CASCADE,
        channel_id    TEXT NOT NULL,
        channel_label TEXT NOT NULL,
        points        INTEGER NOT NULL,
        occurred_at   TEXT NOT NULL,
        logged_at     TEXT NOT NULL,
        reverses_seq  INTEGER REFERENCES touch_events(seq)
      );
      CREATE INDEX idx_touch_events_person ON touch_events(person_id, occurred_at);

      CREATE TABLE settings (
        key   TEXT PRIMARY KEY,
        value TEXT NOT NULL
      );
    `,
  },
  {
    name: '002_circle_half_width',
    sql: `
      ALTER TABLE circles ADD COLUMN half_width INTEGER NOT NULL DEFAULT 0;
    `,
  },
];

function migrate(database: DatabaseSync): void {
  database.exec(`
    CREATE TABLE IF NOT EXISTS migrations (
      name       TEXT PRIMARY KEY,
      applied_at TEXT NOT NULL
    )
  `);

  const applied = new Set(
    database.prepare('SELECT name FROM migrations').all().map((r) => (r as { name: string }).name),
  );

  for (const migration of MIGRATIONS) {
    if (applied.has(migration.name)) continue;
    database.exec('BEGIN');
    try {
      database.exec(migration.sql);
      database
        .prepare('INSERT INTO migrations (name, applied_at) VALUES (?, ?)')
        .run(migration.name, new Date().toISOString());
      database.exec('COMMIT');
    } catch (err) {
      database.exec('ROLLBACK');
      throw new Error(`Migration ${migration.name} failed: ${(err as Error).message}`);
    }
  }

  seedSettings(database);
  seedCircles(database);
  seedChannels(database);
}

/** Defaults are only inserted if absent, so tuned values are never clobbered. */
const DEFAULT_SETTINGS: Record<string, string> = {
  'health.thriving': '1',
  'health.healthy': '0.6',
  'health.thirsty': '0.25',
  'health.rampFloor': '0.2',
  'health.justPottedDays': '3',
  // Which asset pack the UI wears. Mechanics are identical underneath.
  'theme.pack': 'default',
};

function seedSettings(database: DatabaseSync): void {
  const insert = database.prepare(
    'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO NOTHING',
  );
  for (const [key, value] of Object.entries(DEFAULT_SETTINGS)) insert.run(key, value);
}

/**
 * Starting circles — editable, renameable, deletable from the UI. These are
 * just a sensible first shelf, not a fixed schema.
 */
const SEED_CIRCLES: { id: string; name: string; blurb: string; windowDays: number; targetPoints: number }[] = [
  { id: 'full-sun', name: 'Full Sun', blurb: 'The everyday people.', windowDays: 30, targetPoints: 25 },
  { id: 'kitchen-table', name: 'Kitchen Table', blurb: 'Family.', windowDays: 30, targetPoints: 15 },
  { id: 'bright-shade', name: 'Bright Shade', blurb: 'Good friends, steady but not daily.', windowDays: 60, targetPoints: 10 },
  { id: 'perennials', name: 'Perennials', blurb: 'Come back on their own. Deep roots.', windowDays: 180, targetPoints: 5 },
  { id: 'cuttings', name: 'Cuttings', blurb: 'New, actively rooting.', windowDays: 14, targetPoints: 20 },
];

function seedCircles(database: DatabaseSync): void {
  const insert = database.prepare(
    `INSERT INTO circles (id,name,blurb,window_days,target_points,sort_order,created_at)
     VALUES (?,?,?,?,?,?,?) ON CONFLICT(id) DO NOTHING`,
  );
  const timestamp = new Date().toISOString();
  SEED_CIRCLES.forEach((c, i) => {
    insert.run(c.id, c.name, c.blurb, c.windowDays, c.targetPoints, i, timestamp);
  });
}

/** Starting channels and their point values — all editable in Settings. */
const SEED_CHANNELS: { id: string; label: string; glyph: string; points: number }[] = [
  { id: 'thinking-of-you', label: 'Meme / link / thinking of you', glyph: '💭', points: 1 },
  { id: 'text', label: 'Text or DM', glyph: '💬', points: 2 },
  { id: 'long-text', label: 'Long text exchange', glyph: '📝', points: 3 },
  { id: 'voice-note', label: 'Voice note', glyph: '🎙️', points: 3 },
  { id: 'call', label: 'Phone call', glyph: '📞', points: 5 },
  { id: 'video-call', label: 'Video call', glyph: '🎥', points: 6 },
  { id: 'letter', label: 'Letter or postcard', glyph: '✉️', points: 8 },
  { id: 'care-package', label: 'Care package', glyph: '📦', points: 10 },
  { id: 'visit', label: 'In-person visit', glyph: '🌿', points: 12 },
  { id: 'trip', label: 'Stayed with them / trip', glyph: '🧳', points: 20 },
];

function seedChannels(database: DatabaseSync): void {
  const insert = database.prepare(
    `INSERT INTO channels (id,label,glyph,points,sort_order,active)
     VALUES (?,?,?,?,?,1) ON CONFLICT(id) DO NOTHING`,
  );
  SEED_CHANNELS.forEach((c, i) => insert.run(c.id, c.label, c.glyph, c.points, i));
}

/**
 * `node:sqlite` returns null-prototype row objects. Copying them to plain
 * objects keeps spreads, JSON and React predictable.
 */
export function plain<T>(row: unknown): T {
  return { ...(row as object) } as T;
}

export function plainAll<T>(rows: unknown[]): T[] {
  return rows.map((r) => plain<T>(r));
}

/** Runs `fn` in a transaction, rolling back if it throws. */
export function tx<T>(fn: () => T): T {
  const database = getDb();
  database.exec('BEGIN');
  try {
    const result = fn();
    database.exec('COMMIT');
    return result;
  } catch (err) {
    database.exec('ROLLBACK');
    throw err;
  }
}

export function getSetting(key: string): string | null {
  const row = getDb().prepare('SELECT value FROM settings WHERE key = ?').get(key);
  return row ? (row as { value: string }).value : null;
}

export function getNumericSetting(key: string, fallback: number): number {
  const raw = getSetting(key);
  if (raw === null) return fallback;
  const n = Number(raw);
  return Number.isFinite(n) ? n : fallback;
}

export function setSetting(key: string, value: string): void {
  getDb()
    .prepare(
      'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
    )
    .run(key, value);
}

export function newId(): string {
  return crypto.randomUUID();
}

export function now(): string {
  return new Date().toISOString();
}

export function today(): string {
  return new Date().toISOString().slice(0, 10);
}
