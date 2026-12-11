/** 0 no known risk, 1 low, 2 moderate, 3 high. */
export type Risk = 0 | 1 | 2 | 3;

export interface AdditiveInfo {
  name: string;
  risk: Risk;
  note?: string;
}

const A = (name: string, risk: Risk, note?: string): AdditiveInfo => ({ name, risk, note });
const AZO_NOTE = 'Synthetic azo dye; EU requires a warning on child activity and attention';

/** INS (Indian / Codex) numbers, which match EU E-numbers. */
export const ADDITIVES: Record<string, AdditiveInfo> = {
  '100': A('Curcumin', 0),
  '102': A('Tartrazine', 2, AZO_NOTE),
  '104': A('Quinoline yellow', 2, 'Synthetic dye; EU requires a warning on child activity and attention'),
  '110': A('Sunset yellow', 2, AZO_NOTE),
  '122': A('Carmoisine', 2, AZO_NOTE),
  '124': A('Ponceau 4R', 2, AZO_NOTE),
  '129': A('Allura red', 2, AZO_NOTE),
  '133': A('Brilliant blue', 1, 'Synthetic dye'),
  '150a': A('Plain caramel', 0),
  '150b': A('Caustic sulphite caramel', 1),
  '150c': A('Ammonia caramel', 1, 'Can contain 4-MEI'),
  '150d': A('Sulphite ammonia caramel', 2, 'Can contain 4-MEI, a possible carcinogen'),
  '160a': A('Carotenes', 0),
  '160c': A('Paprika extract', 0),
  '171': A('Titanium dioxide', 3, 'Banned as a food additive in the EU since 2022'),
  '202': A('Potassium sorbate', 1),
  '211': A('Sodium benzoate', 2, 'Can form benzene with vitamin C'),
  '220': A('Sulphur dioxide', 2, 'Can trigger asthma'),
  '223': A('Sodium metabisulphite', 2, 'Sulphite; can trigger asthma'),
  '250': A('Sodium nitrite', 3, 'Forms nitrosamines; linked to colorectal cancer'),
  '296': A('Malic acid', 0),
  '300': A('Ascorbic acid', 0),
  '319': A('TBHQ', 2, 'Synthetic antioxidant; harmful at high doses in animal studies'),
  '320': A('BHA', 3, 'Possible human carcinogen (IARC 2B)'),
  '321': A('BHT', 2, 'Possible endocrine effects'),
  '322': A('Lecithin', 0),
  '330': A('Citric acid', 0),
  '338': A('Phosphoric acid', 1, 'Adds phosphate; acidic, linked to tooth erosion in soft drinks'),
  '339': A('Sodium phosphates', 1, 'Adds phosphate'),
  '341': A('Calcium phosphates', 1, 'Adds phosphate'),
  '407': A('Carrageenan', 2, 'Gut inflammation in animal studies'),
  '412': A('Guar gum', 0),
  '415': A('Xanthan gum', 0),
  '422': A('Glycerol', 0),
  '433': A('Polysorbate 80', 2, 'Disturbs gut bacteria in studies'),
  '450': A('Diphosphates', 1, 'Adds phosphate'),
  '451': A('Triphosphates', 1, 'Adds phosphate'),
  '452': A('Polyphosphates', 2, 'High phosphate intake'),
  '466': A('Carboxymethyl cellulose', 2, 'Disturbed gut bacteria in a human trial'),
  '471': A('Mono- and diglycerides', 1, 'Can carry trans fats'),
  '481': A('Sodium stearoyl lactylate', 1),
  '500': A('Sodium bicarbonate', 0),
  '501': A('Potassium carbonate', 0),
  '503': A('Ammonium carbonate', 0),
  '508': A('Potassium chloride', 0),
  '621': A('Monosodium glutamate', 1, 'Adds sodium'),
  '627': A('Disodium guanylate', 1, 'Adds sodium'),
  '631': A('Disodium inosinate', 1, 'Adds sodium'),
  '635': A('Disodium ribonucleotides', 1, 'Adds sodium'),
  '950': A('Acesulfame K', 2, 'Artificial sweetener; long-term effects debated'),
  '951': A('Aspartame', 2, 'Possibly carcinogenic (IARC 2B, 2023)'),
  '955': A('Sucralose', 2, 'Artificial sweetener; may affect gut bacteria and glucose response'),
  '960': A('Steviol glycosides', 0),
  '965': A('Maltitol', 1, 'Sugar alcohol; raises blood sugar a little, laxative in excess'),
  '967': A('Xylitol', 1, 'Sugar alcohol'),
  '260': A('Acetic acid', 0),
  '262': A('Sodium acetates', 0),
  '270': A('Lactic acid', 0),
  '290': A('Carbon dioxide', 0),
  '325': A('Sodium lactate', 0),
  '327': A('Calcium lactate', 0),
  '331': A('Sodium citrates', 0),
  '332': A('Potassium citrates', 0),
  '333': A('Calcium citrates', 0),
  '334': A('Tartaric acid', 0),
  '401': A('Sodium alginate', 0),
  '410': A('Locust bean gum', 0),
  '414': A('Gum arabic', 0),
  '440': A('Pectin', 0),
  '460': A('Cellulose', 0),
  '461': A('Methyl cellulose', 1),
  '476': A('Polyglycerol polyricinoleate', 1),
  '516': A('Calcium sulphate', 0),
  '524': A('Sodium hydroxide', 0),
  '551': A('Silicon dioxide', 1, 'Anti-caking agent; nanoparticle safety under review in the EU'),
  '552': A('Calcium silicate', 1),
  '170': A('Calcium carbonate', 0),
  '900': A('Dimethyl polysiloxane', 1, 'Anti-foaming agent'),
  '1101': A('Proteases', 0),
  '1400': A('Dextrins', 0),
  '1404': A('Oxidised starch', 1, 'Modified starch'),
  '1412': A('Distarch phosphate', 1, 'Modified starch'),
  '1450': A('Starch sodium octenyl succinate', 1, 'Modified starch'),
  '1100': A('Amylases', 0),
  '1422': A('Acetylated distarch adipate', 1, 'Modified starch'),
  '1442': A('Hydroxypropyl distarch phosphate', 1, 'Modified starch'),
};

export const AZO_DYES = ['102', '104', '110', '122', '124', '129'];
export const SWEETENERS = ['950', '951', '955', '960', '965', '967'];

export interface FoundAdditive extends AdditiveInfo {
  code: string;
}

const CLASS_WORDS =
  /(INS|E)\s*-?\s*$|emulsif|stabili|preserv|colou?r|acidity|raising|enhancer|sweeten|antioxid|humect|thicken|agent|conditioner|INS\s*\d/i;

/**
 * Finds INS / E numbers in an ingredient list. A bare number counts only when an
 * additive class word or an INS/E prefix sits just before it, so "6%" or "20 g" never match.
 */
export function findAdditives(text: string): FoundAdditive[] {
  const found = new Map<string, FoundAdditive>();
  const txt = String(text || '');
  const re = /\b(\d{3,4})([a-d])?\b/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(txt))) {
    const num = Number(m[1]);
    if (num < 100 || num > 1599) continue;
    const after = txt.slice(m.index + m[0].length, m.index + m[0].length + 4);
    if (/^\s?(%|g\b|mg|kcal|ml)/i.test(after)) continue;
    const before = txt.slice(Math.max(0, m.index - 60), m.index);
    if (!CLASS_WORDS.test(before)) continue;
    const letter = (m[2] || '').toLowerCase();
    const key = ADDITIVES[m[1] + letter] ? m[1] + letter : m[1];
    const info = ADDITIVES[key] ?? { name: 'Unrated additive', risk: 1 as Risk, note: 'Not yet rated in Sach; counted as low risk' };
    found.set(key, { code: key, ...info });
  }
  return [...found.values()];
}
