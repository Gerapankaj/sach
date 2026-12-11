import { Link } from 'react-router-dom';
import { bandOf, PERSONAS, type Persona, type Warning } from '@sach/shared';
import { useAppState } from '../state.tsx';

export const bandColor = (score: number) =>
  ({ Excellent: 'var(--ex)', Good: 'var(--gd)', Poor: 'var(--po)', Bad: 'var(--bd)' })[bandOf(score)];

export function ScoreRing({ score, size = 132 }: { score: number; size?: number }) {
  const C = 2 * Math.PI * 54;
  return (
    <div className="ring" style={{ width: size, height: size }} role="img" aria-label={`Score ${score} out of 100, ${bandOf(score)}`}>
      <svg viewBox="0 0 120 120">
        <circle cx="60" cy="60" r="54" fill="none" stroke="var(--soft)" strokeWidth="12" />
        <circle
          cx="60" cy="60" r="54" fill="none" stroke={bandColor(score)} strokeWidth="12" strokeLinecap="round"
          strokeDasharray={C} strokeDashoffset={C * (1 - score / 100)}
        />
      </svg>
      <div>
        <b>{score}</b>
        <span>out of 100</span>
      </div>
    </div>
  );
}

export const ScoreDot = ({ score }: { score: number }) => (
  <span className="mini" style={{ background: bandColor(score) }} aria-label={`Score ${score}`}>
    {score}
  </span>
);

export function WarningLabels({ warnings }: { warnings: Warning[] }) {
  if (!warnings.length)
    return (
      <span className="calm">
        <span className="dot" style={{ background: 'var(--ex)' }} />
        No red warning labels
      </span>
    );
  return (
    <div className="fop" aria-label="Warning labels">
      {warnings.map((w) => (
        <div className="oct" key={w.label}>
          <div>
            <strong>{w.label}</strong>
            <small>{w.detail}</small>
          </div>
        </div>
      ))}
    </div>
  );
}

export function PersonaPicker() {
  const { persona, setPersona } = useAppState();
  return (
    <div className="who" role="group" aria-label="Reading for">
      <b>Reading for</b>
      {(Object.keys(PERSONAS) as Persona[]).map((p) => (
        <button key={p} className="chip" aria-pressed={persona === p} onClick={() => setPersona(p)}>
          {PERSONAS[p]}
        </button>
      ))}
    </div>
  );
}

export function ProductTile({ id, name, brand, score, sub }: { id: number; name: string; brand?: string | null; score: number; sub?: string }) {
  return (
    <Link className="tile" to={`/product/${id}`}>
      <ScoreDot score={score} />
      <span>
        <b>{name}</b>
        {(brand || sub) && <small>{[brand, sub].filter(Boolean).join(' · ')}</small>}
      </span>
    </Link>
  );
}

export function Status({ text, error, busy }: { text?: string; error?: boolean; busy?: boolean }) {
  if (!text) return <p className="status" role="status" />;
  return (
    <p className={`status${error ? ' err' : ''}`} role="status">
      {busy && <span className="spin" />}
      {text}
    </p>
  );
}
