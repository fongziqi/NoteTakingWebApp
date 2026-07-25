import { Router } from 'express';
import { z } from 'zod';
import { getDb } from '../db/connection.js';
import { validate } from '../middleware/validate.js';
import { requireAuth } from '../middleware/auth.js';
import {
  listNotes,
  getNote,
  createNote,
  updateNote,
  deleteNote,
} from '../services/notesService.js';

export const notesRouter = Router();

// Every notes route is owner-scoped; anonymous requests never reach them.
notesRouter.use('/notes', requireAuth);

const idSchema = z.object({
  id: z.coerce.number().int().positive('Must be a positive integer'),
});

/** Tag names are normalised server-side; the client may send any casing. */
const tagListSchema = z
  .array(z.string().trim().min(1, 'Required').max(40, 'Must be 40 characters or fewer'))
  .max(20, 'A note may carry at most 20 tags');

const listQuerySchema = z.object({
  view: z.enum(['all', 'starred', 'archived']).default('all'),
  tag: z.string().trim().min(1).max(40).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
  offset: z.coerce.number().int().min(0).default(0),
  // `q` search and the `category` filter arrive in Phases 4–5.
});

const createSchema = z.object({
  title: z.string().max(200, 'Must be 200 characters or fewer').default(''),
  body: z.string().default(''),
  tags: tagListSchema.optional(),
});

const patchSchema = z
  .object({
    title: z.string().max(200, 'Must be 200 characters or fewer'),
    body: z.string(),
    starred: z.boolean(),
    archived: z.boolean(),
    tags: tagListSchema,
  })
  .partial();

notesRouter.get('/notes', validate(listQuerySchema, 'query'), async (req, res) => {
  const db = await getDb();
  const { view, tag, limit, offset } = req.query;
  res.json(await listNotes(db, req.user.id, { view, tag, limit, offset }));
});

notesRouter.post('/notes', validate(createSchema), async (req, res) => {
  const db = await getDb();
  const note = await createNote(db, req.user.id, req.body);
  res.status(201).location(`/api/notes/${note.id}`).json({ note });
});

notesRouter.get('/notes/:id', validate(idSchema, 'params'), async (req, res) => {
  const db = await getDb();
  res.json({ note: await getNote(db, req.user.id, req.params.id) });
});

notesRouter.patch(
  '/notes/:id',
  validate(idSchema, 'params'),
  validate(patchSchema),
  async (req, res) => {
    const db = await getDb();
    res.json({ note: await updateNote(db, req.user.id, req.params.id, req.body) });
  },
);

notesRouter.delete('/notes/:id', validate(idSchema, 'params'), async (req, res) => {
  const db = await getDb();
  await deleteNote(db, req.user.id, req.params.id);
  res.status(204).end();
});
