import { describe, expect, it } from 'vitest';
import { analyse, checkClaims, findAdditives, personaNotes, splitIngredients, SAMPLES } from './index.ts';

const byName = (n: string) => SAMPLES.find((s) => s.name === n)!;

describe('splitIngredients', () => {
  it('keeps bracketed sub-lists together', () => {
    expect(splitIngredients('Flour, emulsifiers (INS 322, INS 471), salt')).toEqual([
      'Flour',
      'emulsifiers (INS 322, INS 471)',
      'salt',
    ]);
  });
});

describe('findAdditives', () => {
  it('reads INS numbers, letters and roman suffixes', () => {
    const codes = findAdditives('raising agents (INS 503(ii), INS 500(ii)), colour (INS 150d)').map((a) => a.code);
    expect(codes).toEqual(['503', '500', '150d']);
  });
  it('reads bare numbers after a class word', () => {
    expect(findAdditives('emulsifiers (322, 471)').map((a) => a.code)).toEqual(['322', '471']);
  });
  it('ignores percentages and weights', () => {
    expect(findAdditives('Cereal extract (42%), 100 g, 250 mg sodium')).toEqual([]);
  });
});

describe('analyse', () => {
  it('scores a plain whole food at the top', () => {
    expect(analyse(byName('Rolled oats')).score).toBe(100);
  });
  it('gives a sugary maida biscuit a bad score and red labels', () => {
    const a = analyse(byName('Multigrain cream biscuit'));
    expect(a.band).toBe('Bad');
    expect(a.warnings.map((w) => w.label)).toEqual(['High sugar', 'High sat fat']);
    expect(a.refinedFirst).toBe(true);
  });
  it('uses drink thresholds for liquids', () => {
    const a = analyse(byName('Mango fruit drink'));
    expect(a.unit).toBe('100 ml');
    expect(a.warnings.map((w) => w.label)).toContain('High sugar');
  });
  it('caps the score at 49 with a high-risk additive', () => {
    const a = analyse({ ...byName('Rolled oats'), ingredients: 'Rolled oats, antioxidant (INS 320)' });
    expect(a.score).toBe(49);
    expect(a.cappedByAdditive).toBe(true);
  });
  it('flags hydrogenated fat as trans fat', () => {
    expect(analyse(byName('Ghee-taste vegetable fat')).warnings.map((w) => w.label)).toContain('Trans fat');
  });
  it('ranks every healthier sample above its junk twin', () => {
    const pairs = [
      ['Ragi oats cookie, no maida', 'Multigrain cream biscuit'],
      ['Sprouted ragi malt, unsweetened', 'Health malt drink powder'],
      ['Date and nut protein bar', 'Chocolate protein bar'],
      ['Pure cow ghee', 'Ghee-taste vegetable fat'],
      ['Roasted makhana, lightly salted', 'Masala potato chips'],
      ['Plain dahi (curd)', 'Flavoured yoghurt, strawberry'],
    ];
    for (const [good, bad] of pairs) expect(analyse(byName(good)).score).toBeGreaterThan(analyse(byName(bad)).score);
  });
});

describe('checkClaims', () => {
  it('catches multigrain with maida first and gives the grain share', () => {
    const f = checkClaims(byName('Multigrain cream biscuit'));
    const grain = f.find((x) => x.title === 'Grain claim, maida first')!;
    expect(grain.ok).toBe(false);
    expect(grain.text).toContain('6%');
  });
  it('catches no added sugar with liquid glucose', () => {
    const f = checkClaims(byName('Chocolate protein bar'));
    expect(f.find((x) => x.title === 'Sugar under other names')?.ok).toBe(false);
    expect(f.find((x) => x.title === 'Sweetened another way')?.ok).toBe(false);
  });
  it('applies the FSSAI 20% rule to high protein', () => {
    const f = checkClaims({ ...byName('Date and nut protein bar'), n: { ...byName('Date and nut protein bar').n, protein: 8 } });
    expect(f.find((x) => x.title === 'Not high protein')?.ok).toBe(false);
  });
});

describe('personaNotes', () => {
  it('warns parents about azo dyes', () => {
    const notes = personaNotes(byName('Mango fruit drink'), 'kid');
    expect(notes.find((n) => n.title === 'Colours to avoid')?.text).toContain('Sunset yellow');
  });
});
