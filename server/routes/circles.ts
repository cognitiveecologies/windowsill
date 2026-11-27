import { Router } from 'express';
import { z } from 'zod';
import * as store from '../store.ts';

export const circlesRouter = Router();

const createSchema = z.object({
  name: z.string().min(1).max(120),
  blurb: z.string().max(500).nullable().optional(),
  windowDays: z.number().int().min(1).max(3650),
  targetPoints: z.number().int().min(1).max(10_000),
  halfWidth: z.boolean().optional(),
});

const updateSchema = z.object({
  name: z.string().min(1).max(120).optional(),
  blurb: z.string().max(500).nullable().optional(),
  windowDays: z.number().int().min(1).max(3650).optional(),
  targetPoints: z.number().int().min(1).max(10_000).optional(),
  halfWidth: z.boolean().optional(),
});

circlesRouter.get('/', (_req, res) => {
  res.json(store.listCircles());
});

circlesRouter.post('/', (req, res) => {
  const parsed = createSchema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: 'Invalid circle', issues: parsed.error.issues }); return; }
  res.status(201).json(store.createCircle(parsed.data));
});

circlesRouter.post('/reorder', (req, res) => {
  const parsed = z.object({ orderedIds: z.array(z.string()) }).safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: 'Expected { orderedIds: string[] }' }); return; }
  res.json(store.reorderCircles(parsed.data.orderedIds));
});

circlesRouter.patch('/:id', (req, res) => {
  const parsed = updateSchema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: 'Invalid circle', issues: parsed.error.issues }); return; }
  const updated = store.updateCircle(req.params.id, parsed.data);
  if (!updated) { res.status(404).json({ error: 'Circle not found' }); return; }
  res.json(updated);
});
