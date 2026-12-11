import { config } from './config.ts';
import { openDb, productRepo } from './db.ts';
import { offClient } from './off.ts';
import { labelReader } from './label.ts';
import { createApp } from './app.ts';

const db = openDb(config.dbPath);
const repo = productRepo(db);
const seeded = repo.seedSamples();

const app = createApp({
  repo,
  off: offClient(config.offBase, config.offSearchBase, config.offUserAgent),
  label: labelReader(config.labelModel),
  webDist: config.production ? config.webDist : undefined,
});

const server = app.listen(config.port, () => {
  console.log(`Sach API on http://localhost:${config.port} · ${repo.count()} products${seeded ? ` (seeded ${seeded})` : ''}`);
});

const stop = () => server.close(() => (db.close(), process.exit(0)));
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
