import type { Category, ProductInput } from '@sach/shared';

/** Client for Open Food Facts, the open crowd-built product database (https://openfoodfacts.org). */

const FIELDS = [
  'code',
  'product_name',
  'product_name_en',
  'brands',
  'nutriments',
  'ingredients_text_en',
  'ingredients_text',
  'categories_tags',
  'serving_quantity',
  'labels',
].join(',');

interface OffProduct {
  code?: string;
  product_name?: string;
  product_name_en?: string;
  brands?: string | string[];
  nutriments?: Record<string, number | string | undefined>;
  ingredients_text_en?: string;
  ingredients_text?: string;
  categories_tags?: string[];
  serving_quantity?: number | string;
  labels?: string;
}

export type ExternalProduct = ProductInput & { barcode: string };

export interface OffClient {
  byBarcode(code: string): Promise<ExternalProduct | null>;
  search(q: string): Promise<ExternalProduct[]>;
}

export function guessCategory(tags: string, name = ''): { category: Category; drink: boolean } {
  const t = `${tags} ${name}`.toLowerCase();
  const powder = /powder|malt|instant-beverage/.test(t);
  const drink = !powder && /beverages|drinks|juices|nectars|sodas|buttermilk|lassi/.test(t);
  const category: Category = /biscuit|cookie|cracker|rusk/.test(t)
    ? 'biscuit'
    : /malt|cocoa-and-chocolate-powders|drink-powder|health drink/.test(t)
      ? 'malt'
      : drink
        ? 'drink'
        : /protein-bar|cereal-bars|snack-bars|\bbar\b/.test(t)
          ? 'bar'
          : /ghee|butter|vegetable-fats|cooking-oils|\bfats\b/.test(t)
            ? 'ghee'
            : /noodle|pasta/.test(t)
              ? 'noodles'
              : /chips|crisps|namkeen|salty-snacks|bhujia/.test(t)
                ? 'snack'
                : /breakfast-cereals|muesli|oat|flakes/.test(t)
                  ? 'cereal'
                  : /dairy|yogurt|curd|dahi|cheese|milk/.test(t)
                    ? 'dairy'
                    : 'other';
  return { category, drink };
}

export function mapOff(p: OffProduct, code: string): ExternalProduct | null {
  const m = p.nutriments ?? {};
  const g = (k: string) => {
    const v = Number(m[`${k}_100g`]);
    return Number.isFinite(v) && v >= 0 ? v : 0;
  };
  const name = (p.product_name_en || p.product_name || '').trim();
  if (!name) return null;
  const { category, drink } = guessCategory((p.categories_tags ?? []).join(' '), name);
  const kcal = g('energy-kcal') || g('energy') / 4.184;
  // The search service returns brands as taxonomy ids like "xx:parle"; the product API as "Parle, Other".
  const brand = (Array.isArray(p.brands) ? p.brands[0] : (p.brands || '').split(',')[0])?.replace(/^[a-z]{2}:/, '').trim() || null;
  const sodium = g('sodium') || g('salt') / 2.5;
  return {
    barcode: String(p.code || code),
    name,
    brand,
    category,
    drink,
    serving: Number(p.serving_quantity) || null,
    ingredients: (p.ingredients_text_en || p.ingredients_text || '').trim(),
    claims: '',
    n: {
      kcal: Math.round(kcal * 10) / 10,
      sugar: g('sugars'),
      sat: g('saturated-fat'),
      trans: g('trans-fat'),
      na: Math.round(sodium * 1000),
      fibre: g('fiber'),
      protein: g('proteins'),
    },
  };
}

/** True when the record has enough nutrition data for a fair score. */
export const isComplete = (p: ProductInput) => p.n.kcal > 0 && (p.n.sugar > 0 || p.n.sat > 0 || p.n.protein > 0);

export function offClient(base: string, searchBase: string, userAgent: string, timeoutMs = 8000): OffClient {
  const get = async (url: string) => {
    const res = await fetch(url, { headers: { 'User-Agent': userAgent, Accept: 'application/json' }, signal: AbortSignal.timeout(timeoutMs) });
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`Open Food Facts answered ${res.status}`);
    return res.json() as Promise<Record<string, unknown>>;
  };
  // OFF limits search to about 10 requests a minute, so repeat searches come from memory.
  const cache = new Map<string, { at: number; items: ExternalProduct[] }>();

  return {
    async byBarcode(code) {
      const j = await get(`${base}/api/v2/product/${encodeURIComponent(code)}.json?fields=${FIELDS}`);
      if (!j || j.status !== 1 || !j.product) return null;
      return mapOff(j.product as OffProduct, code);
    },
    async search(q) {
      const key = q.trim().toLowerCase();
      const hit = cache.get(key);
      if (hit && Date.now() - hit.at < 10 * 60_000) return hit.items;
      // Search-a-licious, Open Food Facts' search service. Lucene syntax: Indian products with nutrition data.
      const terms = q.replace(/[^\p{L}\p{N}\s-]/gu, ' ').trim();
      const query = `${terms} AND countries:"en:india" AND nutriments.energy-kcal_100g:*`;
      const j = await get(`${searchBase}/search?langs=en&page_size=24&fields=${FIELDS}&q=${encodeURIComponent(query)}`);
      const items = ((j?.hits as OffProduct[]) ?? [])
        .map((p) => mapOff(p, p.code ?? ''))
        .filter((p): p is ExternalProduct => !!p && !!p.barcode);
      cache.set(key, { at: Date.now(), items });
      return items;
    },
  };
}
