import { beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { SAMPLES } from '@sach/shared';
import { createApp } from '../src/app.ts';
import { openDb, productRepo } from '../src/db.ts';
import { mapOff, type OffClient } from '../src/off.ts';
import { LabelReadError, type LabelReader } from '../src/label.ts';

const offProduct = {
  code: '8901234567890',
  product_name: 'Test atta cookies',
  brands: 'Testco',
  categories_tags: ['en:snacks', 'en:biscuits'],
  ingredients_text_en: 'Whole wheat flour (atta), sugar, butter',
  nutriments: { 'energy-kcal_100g': 470, sugars_100g: 20, 'saturated-fat_100g': 9, sodium_100g: 0.3, fiber_100g: 6, proteins_100g: 8 },
};

const fakeOff = (calls: string[] = []): OffClient => ({
  async byBarcode(code) {
    calls.push(code);
    return code === offProduct.code ? mapOff(offProduct, code) : null;
  },
  async search() {
    return [mapOff(offProduct, offProduct.code)!];
  },
});
const noLabel: LabelReader = {
  read: async () => {
    throw new LabelReadError('Label reading is not set up on this server: add an Anthropic API key.', 503);
  },
};

let app: ReturnType<typeof createApp>;
let calls: string[];
beforeEach(() => {
  const repo = productRepo(openDb(':memory:'));
  repo.seedSamples();
  calls = [];
  app = createApp({ repo, off: fakeOff(calls), label: noLabel });
});

describe('products', () => {
  it('lists seeded products best first', async () => {
    const res = await request(app).get('/api/products?limit=50');
    expect(res.status).toBe(200);
    expect(res.body.total).toBe(SAMPLES.length);
    expect(res.body.items[0].name).toBe('Rolled oats');
  });

  it('filters by aisle and search text', async () => {
    const res = await request(app).get('/api/products?category=bar&q=date');
    expect(res.body.items.map((p: { name: string }) => p.name)).toEqual(['Date and nut protein bar']);
  });

  it('returns a product with its analysis, and better picks', async () => {
    const list = await request(app).get('/api/products?q=Multigrain');
    const id = list.body.items[0].id;
    const one = await request(app).get(`/api/products/${id}`);
    expect(one.body.analysis.warnings.length).toBe(2);
    const alt = await request(app).get(`/api/products/${id}/alternatives`);
    expect(alt.body[0].name).toBe('Ragi oats cookie, no maida');
  });

  it('creates, validates and updates a product', async () => {
    const bad = await request(app).post('/api/products').send({ name: '' });
    expect(bad.status).toBe(400);
    const body = { ...SAMPLES[16], name: 'My oats', barcode: '89012345' };
    const made = await request(app).post('/api/products').send(body);
    expect(made.status).toBe(201);
    expect(made.body.source).toBe('user');
    const dup = await request(app).post('/api/products').send(body);
    expect(dup.status).toBe(409);
    const upd = await request(app).put(`/api/products/${made.body.id}`).send({ ...body, n: { ...body.n, sugar: 40 } });
    expect(upd.body.score).toBeLessThan(made.body.score);
  });
});

describe('barcode lookup', () => {
  it('fetches from Open Food Facts once, then serves from our database', async () => {
    const first = await request(app).get(`/api/barcode/${offProduct.code}`);
    expect(first.body.from).toBe('off');
    expect(first.body.product.category).toBe('biscuit');
    expect(first.body.product.n.na).toBe(300);
    const second = await request(app).get(`/api/barcode/${offProduct.code}`);
    expect(second.body.from).toBe('local');
    expect(calls).toEqual([offProduct.code]);
  });

  it('says when nobody has the product', async () => {
    const res = await request(app).get('/api/barcode/8900000000001');
    expect(res.status).toBe(404);
    expect(res.body.barcode).toBe('8900000000001');
  });

  it('rejects something that is not a barcode', async () => {
    expect((await request(app).get('/api/barcode/12')).status).toBe(400);
  });
});

describe('external search and label reading', () => {
  it('scores external results', async () => {
    const res = await request(app).get('/api/external/search?q=cookies');
    expect(res.body[0].score).toBeGreaterThan(0);
    expect(res.body[0].localId).toBeNull();
  });

  it('explains when label reading is not configured', async () => {
    const res = await request(app)
      .post('/api/label/read')
      .send({ images: [{ mediaType: 'image/jpeg', data: 'a'.repeat(200) }] });
    expect(res.status).toBe(503);
  });
});
