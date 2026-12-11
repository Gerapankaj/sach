import { AZO_DYES, SWEETENERS, findAdditives, type FoundAdditive } from './additives.ts';
import type { Persona, ProductInput } from './types.ts';

const SUGAR_WORDS =
  /\b(sugar|invert|liquid glucose|glucose|dextrose|maltodextrin|malt extract|jaggery|gur|honey|corn syrup|fructose|sucrose|molasses|maltose|condensed milk|fruit juice concentrate|date syrup|cane)\b/i;
const REFINED = /maida|refined (wheat )?flour|^wheat flour/i;
const BAD_FAT = /hydrogenated|vanaspati|shortening|interesteri[sz]ed|bakery fat/i;
const PALM = /palm|palmolein/i;

const r1 = (x: number) => Math.round(x * 10) / 10;
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const base = (s: string) => s.replace(/\s*\(.*$/, '');

/** Splits an ingredient list on top-level commas, keeping sub-lists in brackets together. */
export function splitIngredients(text: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let cur = '';
  for (const ch of String(text || '')) {
    if (ch === '(' || ch === '[') depth++;
    if (ch === ')' || ch === ']') depth = Math.max(0, depth - 1);
    if ((ch === ',' || ch === ';' || ch === '.') && depth === 0) {
      if (cur.trim()) out.push(cur.trim());
      cur = '';
    } else cur += ch;
  }
  if (cur.trim()) out.push(cur.trim());
  return out.map((x) => x.replace(/^(noodles|tastemaker|seasoning)\s*:\s*/i, '')).filter(Boolean);
}

export type IngredientKind = 'sugar' | 'fat' | 'refined' | 'plain';
export function ingredientKind(item: string): IngredientKind {
  if (SUGAR_WORDS.test(item)) return 'sugar';
  if (BAD_FAT.test(item) || PALM.test(item)) return 'fat';
  if (REFINED.test(item) && !/whole|atta/i.test(item)) return 'refined';
  return 'plain';
}

export interface Warning {
  label: 'High sugar' | 'High sat fat' | 'High salt' | 'Trans fat';
  detail: string;
}

export interface Analysis {
  score: number;
  band: Band;
  parts: { nutrition: number; additives: number; ingredients: number };
  cappedByAdditive: boolean;
  warnings: Warning[];
  items: string[];
  additives: FoundAdditive[];
  sugarNames: string[];
  firstIngredient: string;
  refinedFirst: boolean;
  hasBadFat: boolean;
  hasPalm: boolean;
  thresholds: { sugar: number; sat: number; na: number };
  unit: '100 g' | '100 ml';
}

export type Band = 'Excellent' | 'Good' | 'Poor' | 'Bad';
export const bandOf = (score: number): Band =>
  score >= 75 ? 'Excellent' : score >= 50 ? 'Good' : score >= 25 ? 'Poor' : 'Bad';

/** "High" cut-offs per 100 g / 100 ml (UK FSA), used until FSSAI notifies its own. */
export const THRESHOLDS = {
  food: { sugar: 22.5, sat: 5, na: 600 },
  drink: { sugar: 11.25, sat: 2.5, na: 300 },
};

export function analyse(p: ProductInput): Analysis {
  const n = p.n;
  const drink = !!p.drink;
  const items = splitIngredients(p.ingredients);
  const lower = String(p.ingredients || '').toLowerCase();
  const additives = findAdditives(p.ingredients);
  const sugarNames = [
    ...new Set(
      items.flatMap((i) => [...i.matchAll(new RegExp(SUGAR_WORDS.source, 'gi'))].map((m) => m[1].toLowerCase())),
    ),
  ];
  const first = items[0] ?? '';
  const refinedFirst = REFINED.test(first) && !/whole|atta/i.test(first);
  const sugarFirst = /^sugar/i.test(first);
  const hasBadFat = BAD_FAT.test(lower);
  const hasPalm = PALM.test(lower);

  // Nutrition, 60 points: adapted Nutri-Score negative and positive points.
  const kj = (n.kcal || 0) * 4.184;
  const salt = ((n.na || 0) * 2.5) / 1000;
  let neg = drink
    ? Math.min(10, Math.floor(kj / 30)) + Math.min(10, Math.floor((n.sugar || 0) / 1.5))
    : Math.min(10, Math.floor(kj / 335)) + Math.min(15, Math.floor((n.sugar || 0) / 3.4));
  neg += Math.min(10, Math.floor(n.sat || 0));
  neg += Math.min(20, Math.floor(salt / 0.2));
  neg += Math.min(10, Math.floor((n.trans || 0) / 0.2));
  const fibre = (n.fibre || 0) >= 3 ? Math.min(5, Math.floor(((n.fibre || 0) - 3) / 1.1) + 1) : 0;
  const protein = Math.min(7, Math.floor((n.protein || 0) / 2.4));
  const N = neg - fibre - (neg >= 11 ? 0 : protein);
  const nutrition = Math.round(60 * clamp01(drink ? (15 - N) / 15 : (28 - N) / 33));

  // Additives, 30 points.
  let add = 30;
  let high = false;
  for (const a of additives) {
    if (a.risk === 3) {
      add -= 15;
      high = true;
    } else if (a.risk === 2) add -= 8;
    else if (a.risk === 1) add -= 3;
  }
  add = Math.max(0, add);

  // Ingredient quality, 10 points.
  let ing = 10;
  if (refinedFirst || sugarFirst) ing -= 4;
  if (hasPalm) ing -= 3;
  if (hasBadFat || (n.trans || 0) > 0.2) ing -= 5;
  if (sugarNames.length >= 3) ing -= 3;
  ing = Math.max(0, ing);

  let score = nutrition + add + ing;
  if (high) score = Math.min(49, score);

  const t = drink ? THRESHOLDS.drink : THRESHOLDS.food;
  const unit = drink ? '100 ml' : '100 g';
  const warnings: Warning[] = [];
  if ((n.sugar || 0) > t.sugar) warnings.push({ label: 'High sugar', detail: `${r1(n.sugar)} g / ${unit}` });
  if ((n.sat || 0) > t.sat) warnings.push({ label: 'High sat fat', detail: `${r1(n.sat)} g / ${unit}` });
  if ((n.na || 0) > t.na) warnings.push({ label: 'High salt', detail: `${Math.round(n.na)} mg sodium` });
  if (hasBadFat || (n.trans || 0) > 0.2)
    warnings.push({ label: 'Trans fat', detail: n.trans ? `${r1(n.trans)} g / ${unit}` : 'hydrogenated fat' });

  return {
    score,
    band: bandOf(score),
    parts: { nutrition, additives: add, ingredients: ing },
    cappedByAdditive: high && score === 49,
    warnings,
    items,
    additives,
    sugarNames,
    firstIngredient: first,
    refinedFirst,
    hasBadFat,
    hasPalm,
    thresholds: t,
    unit,
  };
}

export const scoreOf = (p: ProductInput) => analyse(p).score;

export interface Finding {
  ok: boolean;
  title: string;
  text: string;
}

/** Checks front-of-pack claims against the back of the pack. */
export function checkClaims(p: ProductInput, a: Analysis = analyse(p)): Finding[] {
  const c = String(p.claims || '').toLowerCase();
  const n = p.n;
  const out: Finding[] = [];
  const pct = (it?: string) => {
    const m = it?.match(/(\d+(?:\.\d+)?)\s*%/);
    return m ? Number(m[1]) : null;
  };
  const yes = (title: string, text: string) => out.push({ ok: true, title, text });
  const no = (title: string, text: string) => out.push({ ok: false, title, text });

  if (/multi ?grain|whole ?grain|whole wheat|atta|millet|ragi|oats|grains/.test(c)) {
    const g = a.items.find((i) => /multi ?grain|whole|atta|millet|ragi|oat|jowar|bajra/i.test(i));
    const gp = pct(g);
    if (a.refinedFirst)
      no(
        'Grain claim, maida first',
        `The front talks up grains, but the first ingredient is ${base(a.firstIngredient)}.` +
          (gp != null ? ` The grain part is only ${gp}% of the pack.` : ''),
      );
    else yes('Grain claim holds', `First ingredient: ${base(a.firstIngredient)}${gp != null ? ` (${gp}%)` : ''}.`);
  }
  if (/high protein|protein rich|rich in protein|\bprotein\b/.test(c) && n.kcal) {
    const e = Math.round(((n.protein * 4) / n.kcal) * 100);
    if (e >= 20) yes('Protein claim holds', `${e}% of calories come from protein. FSSAI asks for 20% to say “high protein”.`);
    else no('Not high protein', `${e}% of calories come from protein. FSSAI asks for at least 20% to say “high protein”.`);
  }
  if (/no added sugar|sugar[- ]free|zero sugar|no sugar/.test(c)) {
    if (a.sugarNames.length) no('Sugar under other names', `Says no added sugar, but lists ${a.sugarNames.join(', ')}.`);
    else
      yes(
        'No added sugar holds',
        'No sugar or syrup in the ingredient list.' +
          (n.sugar > 10 ? ` Still ${r1(n.sugar)} g natural sugar per ${a.unit}.` : ''),
      );
    const sw = a.additives.filter((x) => SWEETENERS.includes(x.code));
    if (sw.length) no('Sweetened another way', `Contains ${sw.map((x) => x.name).join(', ')}.`);
  }
  if (/health|nutritious|goodness|growth|wholesome|energy|immunity|fortified/.test(c)) {
    if (a.warnings.length)
      no(
        'Health claim, red labels',
        `Marketed as “${p.claims}”, yet carries ${a.warnings.length} red warning${a.warnings.length > 1 ? 's' : ''}.`,
      );
    else yes('Health claim', 'No red warning labels on this one.');
  }
  if (/real fruit|fruit/.test(c)) {
    const f = a.items.find((i) => /fruit|pulp|mango|strawberry|orange|apple/i.test(i));
    const fp = pct(f);
    if (fp != null && fp < 25) no('Not much fruit', `Fruit is ${fp}% of the pack; sugar is ${r1(n.sugar)} g per ${a.unit}.`);
    else yes('Fruit claim', `Fruit content: ${fp != null ? fp + '%' : 'not stated'}.`);
  }
  if (/no maida/.test(c)) {
    if (a.items.some((i) => REFINED.test(i) && !/whole|atta/i.test(i))) no('Contains maida', 'Refined flour is in the list.');
    else yes('No maida holds', 'No refined flour in the list.');
  }
  if (/trans/.test(c) && a.hasBadFat) no('Hydrogenated fat inside', '“Zero trans” can legally mean under 0.2 g per serving.');
  if (/natural/.test(c)) {
    const syn = a.additives.filter((x) => AZO_DYES.includes(x.code) || /^1(29|33|50d)$/.test(x.code));
    if (syn.length || /artificial/i.test(p.ingredients))
      no('Not so natural', `Contains ${syn.length ? syn.map((x) => x.name).join(', ') : 'artificial flavouring'}.`);
  }
  if (/pure/.test(c) && a.items.length > 1)
    no('Not pure', `Lists ${a.items.length} ingredients, starting with ${base(a.firstIngredient)}.`);
  if (/not fried|roasted|baked/.test(c)) {
    if (a.hasPalm) no('Not fried, still palm oil', 'Uses palm oil.');
    else yes('Not fried', 'No palm oil or frying fat listed.');
  }
  return out;
}

export interface Note {
  title: string;
  text: string;
}

/** Notes for the person reading: a parent, someone with diabetes, a gym-goer, BP and heart. */
export function personaNotes(p: ProductInput, persona: Persona, a: Analysis = analyse(p)): Note[] {
  const n = p.n;
  const s = Number(p.serving) || 0;
  const sv = s ? `${s} ${p.drink ? 'ml' : 'g'}` : a.unit;
  const k = s ? s / 100 : 1;
  const out: Note[] = [];
  const note = (title: string, text: string) => out.push({ title, text });
  const sug = r1(n.sugar * k);
  const tsp = r1((n.sugar * k) / 4);

  if (persona === 'all' || persona === 'dia') {
    note(s ? 'Sugar per serving' : `Sugar per ${a.unit}`, `${sug} g in ${sv}, about ${tsp} teaspoons.`);
  }
  if (persona === 'dia') {
    const fast = a.sugarNames.filter((x) => /maltodextrin|glucose|dextrose|malt/.test(x));
    if (fast.length) note('Fast sugars', `${fast.join(', ')} raise blood sugar faster than table sugar.`);
    if (a.refinedFirst) note('Refined flour first', 'Maida behaves much like sugar in the blood.');
    note('Fibre', `${r1(n.fibre || 0)} g per ${a.unit}${n.fibre >= 6 ? ', high: slows the rise.' : ', low.'}`);
  }
  if (persona === 'kid') {
    const azo = a.additives.filter((x) => AZO_DYES.includes(x.code));
    if (azo.length)
      note(
        'Colours to avoid',
        `${azo.map((x) => x.name).join(', ')}. In the EU, packs with these must warn they may affect children's activity and attention.`,
      );
    const sw = a.additives.filter((x) => SWEETENERS.includes(x.code) && x.code !== '960');
    if (sw.length) note('Sweeteners', `${sw.map((x) => x.name).join(', ')} are not advised for young children.`);
    note(s ? 'Sugar per serving' : `Sugar per ${a.unit}`, `${sug} g in ${sv}. WHO advises keeping free sugars ideally under 25 g a day, less for small children.`);
    if (a.additives.some((x) => x.risk === 3)) note('High-risk additive', "Best kept off a child's plate.");
  }
  if (persona === 'gym') {
    const per100kcal = n.kcal ? r1((n.protein / n.kcal) * 100) : 0;
    note(
      'Protein',
      `${r1(n.protein * k)} g per ${sv}, ${per100kcal} g per 100 kcal${per100kcal >= 5 ? ', high protein' : ', low for a protein food'}.`,
    );
    note('Calories', `${Math.round(n.kcal * k)} kcal per ${sv}.`);
    if (a.additives.some((x) => x.code === '965' || x.code === '967'))
      note('Sugar alcohols', 'Maltitol still counts as carbs and can upset the stomach.');
    if (a.hasBadFat) note('Hydrogenated fat', 'Trans fat works against heart health whatever your training.');
  }
  if (persona === 'all' || persona === 'bp') {
    note(
      s ? 'Sodium per serving' : `Sodium per ${a.unit}`,
      `${Math.round(n.na * k)} mg in ${sv}, ${Math.round((n.na * k) / 20)}% of the WHO limit of 2,000 mg a day.`,
    );
  }
  if (persona === 'bp') {
    note('Saturated fat', `${r1(n.sat * k)} g per ${sv}.`);
    if (a.hasBadFat) note('Trans fat', 'Hydrogenated fat raises bad cholesterol. Avoid.');
    const hidden = a.additives.filter((x) => /sodium|glutam|guanyl|inosin|ribonuc/i.test(x.name));
    if (hidden.length) note('Hidden sodium', `${hidden.map((x) => x.name).join(', ')} add sodium too.`);
  }
  if (p.category === 'ghee')
    note(
      'Fats are judged by the spoon',
      `${r1(n.sat)} g saturated fat per 100 g. Pure ghee in 1 to 2 teaspoons a day fits most diets; ghee-taste vegetable fat does not.`,
    );
  return out;
}

/** Why a swap is better, in a short phrase. */
export function swapReason(from: ProductInput, to: ProductInput): string {
  const d: string[] = [];
  const a = from.n;
  const b = to.n;
  if (a.sugar - b.sugar >= 3) d.push(`${r1(a.sugar - b.sugar)} g less sugar`);
  if (a.sat - b.sat >= 2) d.push(`${r1(a.sat - b.sat)} g less saturated fat`);
  if (a.na - b.na >= 100) d.push(`${Math.round(a.na - b.na)} mg less sodium`);
  if (b.fibre - a.fibre >= 2) d.push(`${r1(b.fibre - a.fibre)} g more fibre`);
  if (b.protein - a.protein >= 3) d.push(`${r1(b.protein - a.protein)} g more protein`);
  const ax = findAdditives(from.ingredients).length - findAdditives(to.ingredients).length;
  if (ax > 0) d.push(`${ax} fewer additive${ax > 1 ? 's' : ''}`);
  return `${d.slice(0, 3).join(', ') || 'Cleaner ingredients'} per ${from.drink ? '100 ml' : '100 g'}.`;
}
