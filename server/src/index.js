import { createApp } from './app.js';
import { config } from './config.js';
import { migrateDefault } from './db/migrate.js';

// Schema is brought up to date before the first request is served.
const applied = await migrateDefault();
if (applied.length > 0) {
  console.warn(`Applied ${applied.length} migration(s): ${applied.join(', ')}`);
}

const app = createApp();

app.listen(config.port, () => {
  console.warn(`Noted? API listening on http://localhost:${config.port} [${config.env}]`);
});
