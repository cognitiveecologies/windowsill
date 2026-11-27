import { Router } from 'express';
import { z } from 'zod';
import * as store from '../store.ts';
import { ALL_SPECIES } from '../../shared/types.ts';

export const peopleRouter = Router();

// Accepts legacy species too, so a person already on one can still be
// explicitly reassigned — only fresh, species-unspecified creates default
// to the round-robin over the 13 painted species (see store.ts nextSpecies).
const speciesSchema = z.enum(ALL_SPECIES);
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}/, 'Expected an ISO date');

const createSchema = z.object({
  circleId: z.string().min(1),
  name: z.string().min(1).max(120),
  species: speciesSchema.optional(),
  windowDaysOverride: z.number().int().min(1).max(3650).nullable().optional(),
  targetPointsOverride: z.number().int().min(1).max(10_000).nullable().optional(),
  pottedAt: isoDate.optional(),
});

const updateSchema = z.object({
  circleId: z.string().min(1).optional(),
  name: z.string().min(1).max(120).optional(),
  species: speciesSchema.optional(),
  windowDaysOverride: z.number().int().min(1).max(3650).nullable().optional(),
  targetPointsOverride: z.number().int().min(1).max(10_000).nullable().optional(),
});

const dormantSchema = z.object({
  until: isoDate,
  reason: z.string().max(300).nullable().optional(),
});

peopleRouter.get('/', (req, res) => {
  const circleId = typeof req.query.circleId === 'string' ? req.query.circleId : undefined;
  res.json(store.listPeople(circleId));
});

peopleRouter.post('/', (req, res) => {
  const parsed = createSchema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: 'Invalid person', issues: parsed.error.issues }); return; }
  if (!store.getCircle(parsed.data.circleId)) { res.status(404).json({ error: 'Circle not found' }); return; }
  res.status(201).json(store.createPerson(parsed.data));
});

peopleRouter.get('/:id', (req, res) => {
  const detail = store.getPersonDetail(req.params.id);
  if (!detail) { res.status(404).json({ error: 'Person not found' }); return; }
  res.json(detail);
});

peopleRouter.patch('/:id', (req, res) => {
  const parsed = updateSchema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: 'Invalid person', issues: parsed.error.issues }); return; }
  const updated = store.updatePerson(req.params.id, parsed.data);
  if (!updated) { res.status(404).json({ error: 'Person not found' }); return; }
  res.json(updated);
});

peopleRouter.delete('/:id', (req, res) => {
  const archived = store.archivePerson(req.params.id);
  if (!archived) { res.status(404).json({ error: 'Person not found' }); return; }
  res.json(archived);
});

peopleRouter.post('/:id/dormant', (req, res) => {
  const parsed = dormantSchema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: 'Expected { until, reason? }', issues: parsed.error.issues }); return; }
  const updated = store.setDormant(req.params.id, parsed.data.until, parsed.data.reason ?? null);
  if (!updated) { res.status(404).json({ error: 'Person not found' }); return; }
  res.json(updated);
});

peopleRouter.delete('/:id/dormant', (req, res) => {
  const updated = store.clearDormant(req.params.id);
  if (!updated) { res.status(404).json({ error: 'Person not found' }); return; }
  res.json(updated);
});
