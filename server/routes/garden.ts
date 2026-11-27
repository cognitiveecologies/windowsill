import { Router } from 'express';
import * as store from '../store.ts';

/**
 * A read-only feed of touch events for other tools (a dashboard, a habit
 * tracker). Events are append-only and cursor-addressed, so a reader can
 * replay the entire history from seq 0 at any time. Nothing here mutates.
 */
export const gardenRouter = Router();

gardenRouter.get('/events', (req, res) => {
  const since = Number(req.query.since ?? 0);
  const limit = Math.min(Number(req.query.limit ?? 500), 5000);

  if (!Number.isFinite(since) || since < 0) {
    res.status(400).json({ error: '`since` must be a non-negative number' });
    return;
  }

  const events = store.listEventsSince(since, limit);
  res.json({
    events,
    nextCursor: events.length > 0 ? events[events.length - 1]!.seq : since,
    hasMore: events.length === limit,
  });
});

gardenRouter.get('/summary', (_req, res) => {
  res.json(store.getGardenSummary());
});

gardenRouter.get('/export', (_req, res) => {
  res.setHeader('Content-Disposition', 'attachment; filename="windowsill-history.json"');
  res.json({
    exportedAt: new Date().toISOString(),
    schema: 'windowsill.touch-events.v1',
    summary: store.getGardenSummary(),
    events: store.listEventsSince(0, 1_000_000),
  });
});
