import { Router } from 'express';
import { z } from 'zod';
import { getDb } from '../db/connection.js';
import { validate } from '../middleware/validate.js';
import { requireAuth } from '../middleware/auth.js';
import { listTags, createTag, deleteTag } from '../services/tagsService.js';

export const tagsRouter = Router();

tagsRouter.use('/tags', requireAuth);

const idSchema = z.object({
  id: z.coerce.number().int().positive('Must be a positive integer'),
});

const createSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Required')
    .max(40, 'Must be 40 characters or fewer')
    .refine((value) => !value.startsWith('#'), 'Leave off the leading #'),
});

tagsRouter.get('/tags', async (req, res) => {
  const db = await getDb();
  res.json({ data: await listTags(db, req.user.id) });
});

tagsRouter.post('/tags', validate(createSchema), async (req, res) => {
  const db = await getDb();
  const tag = await createTag(db, req.user.id, req.body.name);
  res.status(201).location(`/api/tags/${tag.id}`).json({ tag });
});

tagsRouter.delete('/tags/:id', validate(idSchema, 'params'), async (req, res) => {
  const db = await getDb();
  await deleteTag(db, req.user.id, req.params.id);
  res.status(204).end();
});
