import { useSearchParams } from 'react-router-dom';
import { CATEGORIES, type Category } from '@sach/shared';
import { api } from '../api.ts';
import { useLoad } from '../useLoad.ts';
import { bandColor, ProductTile, Status } from '../components/bits.tsx';

export function AislesPage() {
  const [params, setParams] = useSearchParams();
  const cat = (params.get('c') as Category | null) ?? undefined;
  const cats = useLoad(() => api.categories(), []);
  const list = useLoad(() => api.list({ category: cat, sort: 'score', limit: 100 }), [cat]);

  return (
    <div className="band wrap">
      <h1 className="h1s">Aisles</h1>
      <div className="aisles" role="group" aria-label="Aisle">
        <button className="chip" aria-pressed={!cat} onClick={() => setParams({})}>All</button>
        {cats.data
          ?.filter((c) => c.count > 0)
          .map((c) => (
            <button key={c.category} className="chip" aria-pressed={cat === c.category} onClick={() => setParams({ c: c.category })}>
              <span className="dot" style={{ background: bandColor(c.avgScore) }} />
              {CATEGORIES[c.category]} <small>{c.count}</small>
            </button>
          ))}
      </div>
      <p className="note">The dot shows the aisle's average score. Products are listed best first.</p>
      {list.error && <Status text={list.error.message} error />}
      <div className="tiles wide">
        {list.data?.items.map((p) => <ProductTile key={p.id} id={p.id} name={p.name} brand={p.brand} score={p.score} sub={cat ? undefined : CATEGORIES[p.category]} />)}
      </div>
    </div>
  );
}
