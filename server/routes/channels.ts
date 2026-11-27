import { Router } from 'express';
import { z } from 'zod';
import * as store from '../store.ts';

export const channelsRouter = Router();

const createSchema = z.object({
  label: z.string().min(1).max(120),
  glyph: z.string().max(8).optional(),
  points: z.number().int().min(0).max(1000),
});

const updateSchema = z.object({
  label: z.string().min(1).max(120).optional(),
  glyph: z.string().max(8).optional(),
  points: z.number().int().min(0).max(1000).optional(),
  active: z.boolean().optional(),
});

channelsRouter.get('/', (_req, res) => {
  res.json(store.listChannels());
});

channelsRouter.post('/', (req, res) => {
  const parsed = createSchema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: 'Invalid channel', issues: parsed.error.issues }); return; }
  res.status(201).json(store.createChannel(parsed.data));
});

channelsRouter.patch('/:id', (req, res) => {
  const parsed = updateSchema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: 'Invalid channel', issues: parsed.error.issues }); return; }
  const updated = store.updateChannel(req.params.id, parsed.data);
  if (!updated) { res.status(404).json({ error: 'Channel not found' }); return; }
  res.json(updated);
});
