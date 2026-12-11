import {
  analyse,
  CATEGORIES,
  checkClaims,
  ingredientKind,
  PERSONAS,
  personaNotes,
  type ProductInput,
} from '@sach/shared';
import { useAppState } from '../state.tsx';
import { ScoreRing, WarningLabels, bandColor } from './bits.tsx';
import type { ReactNode } from 'react';

const r1 = (x: number) => Math.round(x * 10) / 10;
const RISK = ['no known risk', 'low risk', 'moderate risk', 'high risk'];
const RISK_COLOR = ['var(--ex)', 'var(--gd)', 'var(--po)', 'var(--bd)'];

/** The full report for one product: score, red labels, claim checks, notes, nutrients, ingredients, additives. */
export function ProductReport({ product, meta, children }: { product: ProductInput; meta?: ReactNode; children?: ReactNode }) {
  const { persona } = useAppState();
  const a = analyse(product);
  const claims = checkClaims(product, a);
  const notes = personaNotes(product, persona, a);
  const n = product.n;
  const col = bandColor(a.score);

  const rows: [string, number, number, string, 'bad' | 'good' | 'info'][] = [
    ['Energy', n.kcal, 800, 'kcal', 'info'],
    ['Sugar', n.sugar, a.thresholds.sugar, 'g', 'bad'],
    ['Saturated fat', n.sat, a.thresholds.sat, 'g', 'bad'],
    ['Sodium', n.na, a.thresholds.na, 'mg', 'bad'],
    ['Fibre', n.fibre, 6, 'g', 'good'],
    ['Protein', n.protein, 20, 'g', 'good'],
  ];

  return (
    <article className="report">
      <div className="head">
        <ScoreRing score={a.score} />
        <div>
          <div className="verdict" style={{ color: col }}>{a.band}</div>
          <h2>{product.name}</h2>
          <p className="meta">
            {[product.brand, CATEGORIES[product.category], `per ${a.unit}`].filter(Boolean).join(' · ')}
            {meta}
          </p>
        </div>
      </div>
      <WarningLabels warnings={a.warnings} />
      {children}

      <h3>Front says, back says</h3>
      {claims.length ? (
        <ul className="claims">
          {claims.map((c) => (
            <li key={c.title} className={c.ok ? '' : 'bad'}>
              <i style={{ background: c.ok ? 'var(--ex)' : 'var(--red)' }}>{c.ok ? '✓' : '!'}</i>
              <div><b>{c.title}</b>{c.text}</div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="note">No front-of-pack claims recorded. Add them when you edit the product to have them checked.</p>
      )}

      <h3>Reading for: {PERSONAS[persona]}</h3>
      <ul className="claims">
        {notes.map((x) => (
          <li key={x.title}>
            <i className="inv">i</i>
            <div><b>{x.title}</b>{x.text}</div>
          </li>
        ))}
      </ul>

      <h3>Per {a.unit}</h3>
      <div className="nut">
        {rows.map(([label, v0, t, unit, kind]) => {
          const v = Number(v0) || 0;
          const over = kind === 'bad' && v > t;
          const w = kind === 'info' || kind === 'good' ? Math.min(100, (v / t) * 100) : Math.min(100, (v / t) * 66);
          const c = kind === 'good' ? 'var(--ex)' : over ? 'var(--red)' : kind === 'info' ? 'var(--mute)' : 'var(--po)';
          return (
            <div className="nr" key={label}>
              <span>{label}</span>
              <span className="bar">
                <i style={{ width: `${w}%`, background: c }} />
                {kind === 'bad' && <u />}
              </span>
              <span className={over ? 'over' : ''}>{r1(v)} {unit}</span>
            </div>
          );
        })}
      </div>
      <p className="note">The black tick marks the red-label cut-off.</p>

      <h3>Ingredients, in order ({a.items.length})</h3>
      <div className="ings">
        {a.items.length ? a.items.map((i, k) => <span key={k} className={ingredientKind(i)}>{i}</span>) : <span>Not recorded</span>}
      </div>
      <p className="note">
        Orange outline: sugar{a.sugarNames.length ? ` (${a.sugarNames.length} name${a.sugarNames.length > 1 ? 's' : ''})` : ''}. Red outline: palm or hydrogenated fat. Wavy line: refined flour.
      </p>

      <h3>Additives ({a.additives.length})</h3>
      <div className="adds">
        {a.additives.length ? (
          a.additives.map((x) => (
            <div key={x.code}>
              <span className="dot" style={{ background: RISK_COLOR[x.risk] }} />
              <span>
                <b>INS {x.code} {x.name}</b> · {RISK[x.risk]}
                {x.note && <small>{x.note}</small>}
              </span>
            </div>
          ))
        ) : (
          <p className="note">None found.</p>
        )}
      </div>

      <h3>Where the {a.score} comes from</h3>
      <div className="nut parts">
        {([['Nutrition', a.parts.nutrition, 60], ['Additives', a.parts.additives, 30], ['Ingredients', a.parts.ingredients, 10]] as const).map(
          ([l, v, m]) => (
            <div className="nr" key={l}>
              <span>{l}</span>
              <span className="bar"><i style={{ width: `${(v / m) * 100}%`, background: col }} /></span>
              <span>{v} / {m}</span>
            </div>
          ),
        )}
      </div>
      {a.cappedByAdditive && <p className="note">Capped at 49 because of a high-risk additive.</p>}
    </article>
  );
}
