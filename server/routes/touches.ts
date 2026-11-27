import { Router } from 'express';
import { z } from 'zod';
import * as store from '../store.ts';

export const touchesRouter = Router();

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}/, 'Expected an ISO date');

const logSchema = z.object({
  personId: z.string().min(1),
  channelId: z.string().min(1),
  occurredAt: isoDate.optional(),
});

touchesRouter.post('/', (req, res) => {
  const parsed = logSchema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: 'Invalid touch', issues: parsed.error.issues }); return; }
  try {
    res.status(201).json(store.logTouch(parsed.data));
  } catch (err) {
    res.status(404).json({ error: (err as Error).message });
  }
});

touchesRouter.post('/:seq/reverse', (req, res) => {
  const seq = Number(req.params.seq);
  if (!Number.isInteger(seq)) { res.status(400).json({ error: 'seq must be an integer' }); return; }
  try {
    res.status(201).json(store.reverseTouch(seq));
  } catch (err) {
    res.status(409).json({ error: (err as Error).message });
  }
});
