import 'dotenv/config';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));

const production = process.env.NODE_ENV === 'production';

export const config = {
  // In development the web dev server owns PORT and proxies /api to API_PORT; in production one port serves both.
  port: Number(process.env.API_PORT || (production && process.env.PORT) || 5174),
  dbPath: process.env.SACH_DB || path.resolve(here, '../data/sach.db'),
  webDist: path.resolve(here, '../../web/dist'),
  production,
  /** Open Food Facts asks clients to identify themselves. */
  offUserAgent: process.env.OFF_USER_AGENT || 'Sach/0.1 (open-source food label scanner prototype)',
  offBase: process.env.OFF_BASE || 'https://world.openfoodfacts.org',
  offSearchBase: process.env.OFF_SEARCH_BASE || 'https://search.openfoodfacts.org',
  labelModel: process.env.SACH_LABEL_MODEL || 'claude-opus-5-5',
};
