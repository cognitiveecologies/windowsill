import express from 'express';
import { existsSync } from 'node:fs';
import { networkInterfaces } from 'node:os';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import 'dotenv/config';
import { z } from 'zod';

import { openDb, getDb, plainAll, setSetting } from './db.ts';
import * as store from './store.ts';
import { circlesRouter } from './routes/circles.ts';
import { peopleRouter } from './routes/people.ts';
import { channelsRouter } from './routes/channels.ts';
import { touchesRouter } from './routes/touches.ts';
import { gardenRouter } from './routes/garden.ts';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '..');
// Deliberately NOT `PORT`: that belongs to Vite, and the API silently binding
// to the same port is a maddening thing to debug.
const PORT = Number(process.env.API_PORT ?? 5878);

openDb();

const app = express();
app.use(express.json({ limit: '2mb' }));

/* ---------------------------------------------------------------- *
 * API
 * ---------------------------------------------------------------- */

/** One request powers the whole greenhouse. */
app.get('/api/state', (_req, res) => {
  res.json(store.getState());
});

app.use('/api/circles', circlesRouter);
app.use('/api/people', peopleRouter);
app.use('/api/channels', channelsRouter);
app.use('/api/touches', touchesRouter);
app.use('/api/garden', gardenRouter);

/** Everyone thirsty or wilting, neediest first, each with a reach-out prompt. */
app.get('/api/watering', (_req, res) => {
  res.json(store.getWatering());
});

app.get('/api/settings', (_req, res) => {
  const rows = plainAll<{ key: string; value: string }>(
    getDb().prepare('SELECT key, value FROM settings ORDER BY key').all(),
  );
  res.json(Object.fromEntries(rows.map((r) => [r.key, r.value])));
});

app.patch('/api/settings', (req, res) => {
  const parsed = z.record(z.string(), z.string()).safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: 'Settings must be string key/value pairs' }); return; }
  for (const [key, value] of Object.entries(parsed.data)) setSetting(key, value);
  res.json(parsed.data);
});

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
  });
});

/* ---------------------------------------------------------------- *
 * Client
 * ---------------------------------------------------------------- */

const DIST = resolve(ROOT, 'dist');
if (existsSync(DIST)) {
  app.use(express.static(DIST));
  // SPA fallback — anything not an API route renders the app.
  app.use((req, res, next) => {
    if (req.path.startsWith('/api/')) { next(); return; }
    res.sendFile(resolve(DIST, 'index.html'));
  });
}

/* ---------------------------------------------------------------- *
 * Errors
 * ---------------------------------------------------------------- */

app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error('[error]', err);
  res.status(500).json({ error: err.message });
});

/** The address to open on your phone while you're on the same Wi-Fi. */
function lanAddress(): string | null {
  for (const addresses of Object.values(networkInterfaces())) {
    for (const address of addresses ?? []) {
      if (address.family === 'IPv4' && !address.internal) return address.address;
    }
  }
  return null;
}

const server = app.listen(PORT, '0.0.0.0', () => {
  const lan = lanAddress();
  console.log(`\n  The Windowsill is open.\n`);
  console.log(`    on this computer http://localhost:${PORT}`);
  if (lan) console.log(`    on your phone http://${lan}:${PORT}   (same Wi-Fi)`);
  if (!existsSync(DIST)) console.log(`\n    dev mode — the UI is served by Vite on :5873`);
  console.log('');
});

/**
 * Without this, a second copy dies quietly into a log and the UI silently
 * talks to the older server instead — which looks exactly like your changes
 * not taking effect.
 */
server.on('error', (err: NodeJS.ErrnoException) => {
  if (err.code === 'EADDRINUSE') {
    console.error(
      `\n  Port ${PORT} is already in use — The Windowsill is probably already running.\n` +
        `  Close the other copy, or start this one with a different port:\n\n` +
        `      API_PORT=5879 npm run dev\n`,
    );
    process.exit(1);
  }
  throw err;
});
