import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.ts';
import { openDb, productRepo } from '../src/db.ts';

const dist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../web/dist');
const built = fs.existsSync(path.join(dist, 'index.html'));

describe.skipIf(!built)('production serving (after npm run build)', () => {
  const repo = productRepo(openDb(':memory:'));
  const app = createApp({
    repo,
    off: { byBarcode: async () => null, search: async () => [] },
    label: { read: async () => Promise.reject(new Error('unused')) },
    webDist: dist,
  });

  it('serves the app shell for deep links', async () => {
    for (const url of ['/', '/product/3', '/search?q=ghee']) {
      const res = await request(app).get(url);
      expect(res.status).toBe(200);
      expect(res.type).toBe('text/html');
    }
  });

  it('serves built assets and keeps API 404s as JSON', async () => {
    const asset = fs.readdirSync(path.join(dist, 'assets')).find((f) => f.endsWith('.js'))!;
    expect((await request(app).get(`/assets/${asset}`)).type).toMatch(/javascript/);
    const res = await request(app).get('/api/nope');
    expect(res.status).toBe(404);
    expect(res.body.error).toBeTruthy();
  });
});
