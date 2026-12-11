import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { z } from 'zod';
import { analyse, CATEGORY_KEYS, type Category, type Product } from '@sach/shared';
import type { ProductRepo, Sort } from './db.ts';
import { isComplete, type OffClient } from './off.ts';
import { LabelReadError, type LabelReader } from './label.ts';

const n = (max: number) => z.coerce.number().min(0).max(max);
export const ProductBody = z.object({
  barcode: z
    .string()
    .trim()
    .regex(/^\d{8,14}$/, 'Barcode must be 8 to 14 digits')
    .nullish()
    .or(z.literal('').transform(() => null)),
  name: z.string().trim().min(1).max(160),
  brand: z.string().trim().max(80).nullish(),
  category: z.enum(CATEGORY_KEYS as [Category, ...Category[]]),
  drink: z.boolean(),
  n: z.object({ kcal: n(950), sugar: n(100), sat: n(100), trans: n(100), na: n(40000), fibre: n(100), protein: n(100) }),
  serving: n(5000).nullish(),
  ingredients: z.string().max(4000).default(''),
  claims: z.string().max(400).default(''),
});

const ListQuery = z.object({
  q: z.string().trim().max(80).optional(),
  category: z.enum(CATEGORY_KEYS as [Category, ...Category[]]).optional(),
  sort: z.enum(['score', 'popular', 'recent', 'name']).optional(),
  limit: z.coerce.number().int().optional(),
  offset: z.coerce.number().int().optional(),
});

const LabelBody = z.object({
  images: z
    .array(
      z.object({
        mediaType: z.enum(['image/jpeg', 'image/png', 'image/webp', 'image/gif']),
        data: z.string().min(100).max(7_000_000),
      }),
    )
    .min(1)
    .max(3),
});

const barcodeOk = (c: string) => /^\d{8,14}$/.test(c);

class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly extra: Record<string, unknown> = {},
  ) {
    super(message);
  }
}

/** Adds the scoring breakdown the client shows, so other clients get it too. */
const withAnalysis = (p: Product) => ({ ...p, analysis: analyse(p), complete: isComplete(p) });

/** A small in-memory limiter: label reads cost money, so each address gets a few a minute. */
function rateLimit(perMinute: number) {
  const hits = new Map<string, number[]>();
  return (req: Request, _res: Response, next: NextFunction) => {
    const key = req.ip ?? 'anon';
    const now = Date.now();
    const recent = (hits.get(key) ?? []).filter((t) => now - t < 60_000);
    if (recent.length >= perMinute) return next(new HttpError(429, 'Too many label reads. Wait a minute and try again.'));
    recent.push(now);
    hits.set(key, recent);
    next();
  };
}

export interface Deps {
  repo: ProductRepo;
  off: OffClient;
  label: LabelReader;
  webDist?: string;
}

export function createApp({ repo, off, label, webDist }: Deps) {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '20mb' }));

  const api = express.Router();

  api.get('/health', (_req, res) => {
    res.json({ ok: true, products: repo.count() });
  });

  api.get('/categories', (_req, res) => {
    res.json(repo.categoryCounts());
  });

  api.get('/products', (req, res) => {
    const q = ListQuery.parse(req.query);
    res.json(repo.list({ ...q, sort: q.sort as Sort | undefined }));
  });

  api.post('/products', (req, res) => {
    const body = ProductBody.parse(req.body);
    if (body.barcode && repo.getByBarcode(body.barcode))
      throw new HttpError(409, 'A product with this barcode already exists.', { id: repo.getByBarcode(body.barcode)!.id });
    const created = repo.create(body, req.query.from === 'label' ? 'label' : 'user');
    res.status(201).json(withAnalysis(created));
  });

  const idParam = (req: Request) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1) throw new HttpError(400, 'Bad product id.');
    return id;
  };
  const mustGet = (id: number) => {
    const p = repo.get(id);
    if (!p) throw new HttpError(404, 'No such product.');
    return p;
  };

  api.get('/products/:id', (req, res) => {
    res.json(withAnalysis(mustGet(idParam(req))));
  });

  api.put('/products/:id', (req, res) => {
    const id = idParam(req);
    const cur = mustGet(id);
    const body = ProductBody.parse(req.body);
    const clash = body.barcode ? repo.getByBarcode(body.barcode) : null;
    if (clash && clash.id !== id) throw new HttpError(409, 'Another product already has this barcode.', { id: clash.id });
    // An edited seed or Open Food Facts record becomes community data.
    res.json(withAnalysis(repo.update(id, body, cur.source === 'seed' ? 'seed' : 'user')!));
  });

  api.get('/products/:id/alternatives', (req, res) => {
    res.json(repo.alternatives(mustGet(idParam(req))).map(withAnalysis));
  });

  api.post('/products/:id/scan', (req, res) => {
    if (!repo.bumpScan(idParam(req))) throw new HttpError(404, 'No such product.');
    res.status(204).end();
  });

  /** Barcode lookup: our database first, then Open Food Facts, caching what it finds. */
  api.get('/barcode/:code', async (req, res) => {
    const code = String(req.params.code).replace(/\D/g, '');
    if (!barcodeOk(code)) throw new HttpError(400, 'A barcode is 8 to 14 digits.');
    const local = repo.getByBarcode(code);
    if (local && req.query.refresh !== '1') return res.json({ from: 'local', product: withAnalysis(local) });
    let ext;
    try {
      ext = await off.byBarcode(code);
    } catch {
      if (local) return res.json({ from: 'local', product: withAnalysis(local) });
      throw new HttpError(502, 'Could not reach Open Food Facts. Check the connection, or add the product yourself.', { barcode: code });
    }
    if (!ext) throw new HttpError(404, 'Not in our database or Open Food Facts yet.', { barcode: code });
    const saved = repo.upsertByBarcode(local ? { ...ext, claims: local.claims || ext.claims } : ext, 'off');
    res.json({ from: 'off', product: withAnalysis(saved) });
  });

  /** Searches Open Food Facts for Indian products, marking ones already in our database. */
  api.get('/external/search', async (req, res) => {
    const q = z.string().trim().min(2).max(80).parse(req.query.q);
    let items;
    try {
      items = await off.search(q);
    } catch {
      throw new HttpError(502, 'Could not reach Open Food Facts right now.');
    }
    res.json(
      items.map((p) => {
        const local = repo.getByBarcode(p.barcode);
        return { ...p, score: analyse(p).score, complete: isComplete(p), localId: local?.id ?? null };
      }),
    );
  });

  api.post('/label/read', rateLimit(6), async (req, res) => {
    const { images } = LabelBody.parse(req.body);
    res.json(await label.read(images));
  });

  app.use('/api', api);
  app.use('/api', (_req, _res, next) => next(new HttpError(404, 'No such endpoint.')));

  if (webDist && fs.existsSync(webDist)) {
    app.use(express.static(webDist, { index: false, maxAge: '1h' }));
    app.get(/^(?!\/api\/).*/, (_req, res) => res.sendFile(path.join(webDist, 'index.html')));
  }

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof z.ZodError) {
      return res.status(400).json({ error: 'Some fields need fixing.', issues: err.issues.map((i) => ({ path: i.path.join('.'), message: i.message })) });
    }
    if (err instanceof HttpError) return res.status(err.status).json({ error: err.message, ...err.extra });
    if (err instanceof LabelReadError) return res.status(err.status).json({ error: err.message });
    if (err && typeof err === 'object' && 'type' in err && err.type === 'entity.too.large')
      return res.status(413).json({ error: 'Photos are too large. Use up to three photos.' });
    console.error(err);
    res.status(500).json({ error: 'Something went wrong on our side.' });
  });

  return app;
}
