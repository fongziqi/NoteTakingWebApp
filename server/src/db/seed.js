import { fileURLToPath } from 'node:url';
import { openDb } from './connection.js';
import { migrate } from './migrate.js';
import { register } from '../services/authService.js';
import { createNote, updateNote } from '../services/notesService.js';
import { NOTE_GRADIENTS } from '../lib/noteGradients.js';

export const DEMO_EMAIL = 'demo@noted.app';
export const DEMO_PASSWORD = 'demo12345';
const DEMO_DISPLAY_NAME = 'Demo User';

/**
 * The same five notes from the canonical Claude Design source's own
 * seedNotes() — exercises every view (starred, archived, tagged) out of the
 * box rather than an empty account.
 */
const SEED_NOTES = [
  {
    title: 'On the nature of attention',
    body: 'What we attend to shapes what we become. Every sustained focus is a small act of becoming.\n\nSimone Weil wrote that attention is the rarest and purest form of generosity.',
    tags: ['philosophy', 'writing'],
    starred: true,
    archived: false,
    gradient: NOTE_GRADIENTS[0],
  },
  {
    title: 'Research: Archival typography systems',
    body: 'MoMA catalog from 1941 uses a strict grid with Bodoni for display and a narrow grotesque for captions.\n\nKey findings:\n— 9-column modular grid\n— 18pt leading for body text',
    tags: ['design', 'typography', 'research'],
    starred: false,
    archived: false,
    gradient: NOTE_GRADIENTS[1],
  },
  {
    title: 'Weekly review — 21 July',
    body: 'Done this week:\n— Finished the brand identity proposal\n— Read the first 120 pages of The Periodic Table\n\nCarried forward:\n— Follow up with Marcus',
    tags: ['review', 'personal'],
    starred: false,
    archived: false,
    gradient: NOTE_GRADIENTS[2],
  },
  {
    title: 'Book notes: The Periodic Table',
    body: 'Primo Levi uses the elements as a taxonomy for memory. Each chapter names a substance, then digresses into a story that element catalyzes.',
    tags: ['reading', 'literature'],
    starred: true,
    archived: false,
    gradient: NOTE_GRADIENTS[3],
  },
  {
    title: 'Studio renovation measurements',
    body: 'North wall: 3.4m x 2.6m\nEast wall: 2.1m x 2.6m\n\nElectrician visit scheduled 14 March.',
    tags: ['home', 'projects'],
    starred: false,
    archived: true,
    gradient: NOTE_GRADIENTS[4],
  },
];

/**
 * Populates a demo account with sample notes. Safe to re-run — a no-op if
 * the demo account already exists, so it never duplicates data or clobbers
 * anything a real user has created since.
 */
export async function seed(db) {
  await migrate(db);

  const existing = await db.get('SELECT id FROM users WHERE email = ?', DEMO_EMAIL);
  if (existing) {
    return { seeded: false, userId: existing.id };
  }

  const user = await register(db, {
    email: DEMO_EMAIL,
    password: DEMO_PASSWORD,
    displayName: DEMO_DISPLAY_NAME,
  });

  for (const { title, body, tags, starred, archived, gradient } of SEED_NOTES) {
    const note = await createNote(db, user.id, { title, body, tags });
    await updateNote(db, user.id, note.id, {
      starred,
      archived,
      colorFrom: gradient.from,
      colorTo: gradient.to,
    });
  }

  return { seeded: true, userId: user.id };
}

// CLI entry: `npm run seed`
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const db = await openDb();
  try {
    const result = await seed(db);
    if (result.seeded) {
      console.warn(`Seeded demo account (${DEMO_EMAIL} / ${DEMO_PASSWORD}) with ${SEED_NOTES.length} notes.`);
    } else {
      console.warn(`Demo account already exists (${DEMO_EMAIL}) — nothing to do.`);
    }
  } finally {
    await db.close();
  }
}
