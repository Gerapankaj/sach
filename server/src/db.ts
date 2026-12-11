import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';
import {
  analyse,
  CATEGORY_KEYS,
  SAMPLES,
  type Category,
  type Product,
  type ProductInput,
  type Source,
} from '@sach/shared';

export type DB = Database.Database;

const MIGRATIONS = [
  `CREATE TABLE products (
     id          INTEGER PRIMARY KEY,
     barcode     TEXT UNIQUE,
     name        TEXT NOT NULL,
     brand       TEXT,
     category    TEXT NOT NULL,
     is_drink    INTEGER NOT NULL DEFAULT 0,
     kcal        REAL NOT NULL DEFAULT 0,
     sugar       REAL NOT NULL DEFAULT 0,
     sat_fat     REAL NOT NULL DEFAULT 0,
     trans_fat   REAL NOT NULL DEFAULT 0,
     sodium_mg   REAL NOT NULL DEFAULT 0,
     fibre       REAL NOT NULL DEFAULT 0,
     protein     REAL NOT NULL DEFAULT 0,
     serving     REAL,
     ingredients TEXT NOT NULL DEFAULT '',
     claims      TEXT NOT NULL DEFAULT '',
     source      TEXT NOT NULL,
     score       INTEGER NOT NULL,
     scans       INTEGER NOT NULL DEFAULT 0,
     created_at  TEXT NOT NULL DEFAULT (datetime('now')),
     updated_at  TEXT NOT NULL DEFAULT (datetime('now'))
   );
   CREATE INDEX products_category_score ON products(category, score DESC);
   CREATE INDEX products_name ON products(name COLLATE NOCASE);`,
];

export function openDb(file: string): DB {
  if (file !== ':memory:') fs.mkdirSync(path.dirname(file), { recursive: true });
  const db = new Database(file);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  const version = db.pragma('user_version', { simple: true }) as number;
  for (let v = version; v < MIGRATIONS.length; v++) {
    db.transaction(() => {
      db.exec(MIGRATIONS[v]);
      db.pragma(`user_version = ${v + 1}`);
    })();
  }
  return db;
}

interface Row {
  id: number;
  barcode: string | null;
  name: string;
  brand: string | null;
  category: string;
  is_drink: number;
  kcal: number;
  sugar: number;
  sat_fat: number;
  trans_fat: number;
  sodium_mg: number;
  fibre: number;
  protein: number;
  serving: number | null;
  ingredients: string;
  claims: string;
  source: Source;
  score: number;
  scans: number;
  created_at: string;
  updated_at: string;
}

const toProduct = (r: Row): Product => ({
  id: r.id,
  barcode: r.barcode,
  name: r.name,
  brand: r.brand,
  category: (CATEGORY_KEYS as string[]).includes(r.category) ? (r.category as Category) : 'other',
  drink: !!r.is_drink,
  n: { kcal: r.kcal, sugar: r.sugar, sat: r.sat_fat, trans: r.trans_fat, na: r.sodium_mg, fibre: r.fibre, protein: r.protein },
  serving: r.serving,
  ingredients: r.ingredients,
  claims: r.claims,
  source: r.source,
  score: r.score,
  scans: r.scans,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

const params = (p: ProductInput, source: Source) => ({
  barcode: p.barcode || null,
  name: p.name.trim(),
  brand: p.brand?.trim() || null,
  category: p.category,
  is_drink: p.drink ? 1 : 0,
  kcal: p.n.kcal,
  sugar: p.n.sugar,
  sat_fat: p.n.sat,
  trans_fat: p.n.trans,
  sodium_mg: p.n.na,
  fibre: p.n.fibre,
  protein: p.n.protein,
  serving: p.serving ?? null,
  ingredients: p.ingredients ?? '',
  claims: p.claims ?? '',
  source,
  score: analyse(p).score,
});

export type Sort = 'score' | 'popular' | 'recent' | 'name';
const ORDER: Record<Sort, string> = {
  score: 'score DESC, name',
  popular: 'scans DESC, score DESC',
  recent: 'updated_at DESC, id DESC',
  name: 'name COLLATE NOCASE',
};

export function productRepo(db: DB) {
  const insertSql = db.prepare(`INSERT INTO products
    (barcode,name,brand,category,is_drink,kcal,sugar,sat_fat,trans_fat,sodium_mg,fibre,protein,serving,ingredients,claims,source,score)
    VALUES (@barcode,@name,@brand,@category,@is_drink,@kcal,@sugar,@sat_fat,@trans_fat,@sodium_mg,@fibre,@protein,@serving,@ingredients,@claims,@source,@score)`);
  const updateSql = db.prepare(`UPDATE products SET
    barcode=@barcode,name=@name,brand=@brand,category=@category,is_drink=@is_drink,kcal=@kcal,sugar=@sugar,sat_fat=@sat_fat,
    trans_fat=@trans_fat,sodium_mg=@sodium_mg,fibre=@fibre,protein=@protein,serving=@serving,ingredients=@ingredients,
    claims=@claims,source=@source,score=@score,updated_at=datetime('now') WHERE id=@id`);
  const byId = db.prepare<[number], Row>('SELECT * FROM products WHERE id = ?');
  const byBarcode = db.prepare<[string], Row>('SELECT * FROM products WHERE barcode = ?');

  const repo = {
    get: (id: number) => {
      const r = byId.get(id);
      return r ? toProduct(r) : null;
    },
    getByBarcode: (code: string) => {
      const r = byBarcode.get(code);
      return r ? toProduct(r) : null;
    },
    create(p: ProductInput, source: Source): Product {
      const info = insertSql.run(params(p, source));
      return repo.get(Number(info.lastInsertRowid))!;
    },
    update(id: number, p: ProductInput, source?: Source): Product | null {
      const cur = repo.get(id);
      if (!cur) return null;
      updateSql.run({ ...params(p, source ?? cur.source), id });
      return repo.get(id);
    },
    /** Saves a product fetched from another database, keeping any local edits' id. */
    upsertByBarcode(p: ProductInput & { barcode: string }, source: Source): Product {
      const cur = repo.getByBarcode(p.barcode);
      return cur ? repo.update(cur.id, p, source)! : repo.create(p, source);
    },
    list(opts: { q?: string; category?: Category; sort?: Sort; limit?: number; offset?: number }) {
      const where: string[] = [];
      const args: Record<string, unknown> = {};
      if (opts.q) {
        where.push('(name LIKE @q OR brand LIKE @q OR barcode = @code)');
        args.q = `%${opts.q.replace(/[%_]/g, '')}%`;
        args.code = opts.q.trim();
      }
      if (opts.category) {
        where.push('category = @category');
        args.category = opts.category;
      }
      const clause = where.length ? `WHERE ${where.join(' AND ')}` : '';
      const limit = Math.min(Math.max(opts.limit ?? 24, 1), 100);
      const offset = Math.max(opts.offset ?? 0, 0);
      const rows = db
        .prepare(`SELECT * FROM products ${clause} ORDER BY ${ORDER[opts.sort ?? 'score']} LIMIT ${limit} OFFSET ${offset}`)
        .all(args) as Row[];
      const { total } = db.prepare(`SELECT count(*) AS total FROM products ${clause}`).get(args) as { total: number };
      return { items: rows.map(toProduct), total, limit, offset };
    },
    /** Better picks: same aisle, same form (drink or not), at least 10 points higher. */
    alternatives(p: Product, limit = 3): Product[] {
      return (
        db
          .prepare(
            `SELECT * FROM products WHERE category = ? AND is_drink = ? AND id != ? AND score >= ? ORDER BY score DESC, scans DESC LIMIT ?`,
          )
          .all(p.category, p.drink ? 1 : 0, p.id, p.score + 10, limit) as Row[]
      ).map(toProduct);
    },
    bumpScan: (id: number) => db.prepare('UPDATE products SET scans = scans + 1 WHERE id = ?').run(id).changes > 0,
    categoryCounts: () =>
      db.prepare('SELECT category, count(*) AS count, round(avg(score)) AS avgScore FROM products GROUP BY category').all() as {
        category: Category;
        count: number;
        avgScore: number;
      }[],
    count: () => (db.prepare('SELECT count(*) AS c FROM products').get() as { c: number }).c,
    seedSamples(): number {
      const have = db.prepare("SELECT count(*) AS c FROM products WHERE source = 'seed'").get() as { c: number };
      if (have.c) return 0;
      db.transaction(() => SAMPLES.forEach((s) => repo.create(s, 'seed')))();
      return SAMPLES.length;
    },
  };
  return repo;
}

export type ProductRepo = ReturnType<typeof productRepo>;
