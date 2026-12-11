import { useEffect } from 'react';
import { Link, useParams } from 'react-router-dom';
import { swapReason } from '@sach/shared';
import { api } from '../api.ts';
import { useLoad } from '../useLoad.ts';
import { useAppState } from '../state.tsx';
import { PersonaPicker, ScoreDot, Status } from '../components/bits.tsx';
import { ProductReport } from '../components/ProductReport.tsx';

const SOURCE = { seed: 'Sample product', off: 'From Open Food Facts', user: 'Added by the community', label: 'Read from a label photo' };
const counted = new Set<number>();

export function ProductPage() {
  const id = Number(useParams().id);
  const { remember } = useAppState();
  const p = useLoad(() => api.get(id), [id]);
  const alts = useLoad(() => api.alternatives(id), [id]);

  useEffect(() => {
    if (!p.data) return;
    remember({ id: p.data.id, name: p.data.name, score: p.data.score });
    if (!counted.has(id)) {
      counted.add(id);
      api.scan(id).catch(() => {});
    }
  }, [p.data, id, remember]);

  if (!p.data) return <div className="band wrap"><Status text={p.error?.message ?? 'Loading…'} error={!!p.error} busy={p.loading} /></div>;
  const prod = p.data;

  return (
    <div className="band wrap narrow">
      <PersonaPicker />
      <div className="card">
        <ProductReport
          product={prod}
          meta={<> · {SOURCE[prod.source]}{prod.barcode ? ` · ${prod.barcode}` : ''}</>}
        >
          {!prod.complete && (
            <p className="warnbox">
              Some nutrition numbers are missing, so this score may be unfair. <Link to={`/product/${prod.id}/edit`}>Fill them in from the pack</Link>.
            </p>
          )}
          {alts.data?.map((alt) => (
            <div className="swap" key={alt.id}>
              <ScoreDot score={alt.score} />
              <div>
                <b>Better pick in this aisle: {alt.name}</b>
                <p>{swapReason(prod, alt)}</p>
              </div>
              <Link className="btn" to={`/product/${alt.id}`}>See it</Link>
            </div>
          ))}
        </ProductReport>
        <div className="row actions">
          <Link className="btn" to={`/product/${prod.id}/edit`}>Edit or add claims</Link>
          <Link className="btn" to="/">Scan another</Link>
        </div>
      </div>
    </div>
  );
}
