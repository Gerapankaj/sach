import { config } from './config.ts';
import { openDb, productRepo } from './db.ts';

const db = openDb(config.dbPath);
const added = productRepo(db).seedSamples();
console.log(added ? `Added ${added} sample products to ${config.dbPath}` : 'Sample products are already in the database.');
db.close();
