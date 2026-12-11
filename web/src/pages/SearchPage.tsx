import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { CATEGORIES } from '@sach/shared';
import { api, ApiError } from '../api.ts';
import { useLoad } from '../useLoad.ts';
import { ProductTile, ScoreDot, Status } from '../components/bits.tsx';

export function SearchPage() {
  const [params] = useSearchParams();
  const q = params.get('q')?.trim() ?? '';
  const nav = useNavigate();
  const local = useLoad(() => api.list({ q, limit: 50 }), [q]);
  const ext = useLoad(() => (q.length >= 2 ? api.externalSearch(q) : Promise.resolve([])), [q]);
  const [importing, setImporting] = useState('');
  const [err, setErr] = useState('');

  const open = async (code: string) => {
    setImporting(code);
    setErr('');
    try {
      const r = await api.barcode(code);
      nav(`/product/${r.product.id}`);
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : 'Could not add that product.');
      setImporting('');
    }
  };

  return (
    <div className="band wrap">
      <h1 className="h1s">Results for “{q}”</h1>
      <div className="cols2">
        <section>
          <h3>In Sach ({local.data?.total ?? '…'})</h3>
          {local.error && <Status text={local.error.message} error />}
          <div className="tiles">
            {local.data?.items.map((p) => (
              <ProductTile key={p.id} id={p.id} name={p.name} brand={p.brand} score={p.score} sub={CATEGORIES[p.category]} />
            ))}
          </div>
          {local.data?.total === 0 && <p className="note">Nothing here yet. Try Open Food Facts on the right, or <Link to="/add">add it</Link>.</p>}
        </section>
        <section>
          <h3>From Open Food Facts, India</h3>
          <p className="note">Crowd-sourced data. Opening one saves it to Sach and scores it.</p>
          {ext.loading && <Status text="Searching Open Food Facts…" busy />}
          {ext.error && <Status text={ext.error.message} error />}
          <Status text={err} error />
          <div className="tiles">
            {ext.data?.map((p) => (
              <button
                key={p.barcode}
                className="tile"
                disabled={!!importing}
                onClick={() => (p.localId ? nav(`/product/${p.localId}`) : open(p.barcode))}
              >
                <ScoreDot score={p.score} />
                <span>
                  <b>{p.name}</b>
                  <small>
                    {[p.brand, p.barcode, p.complete ? null : 'missing nutrition data', p.localId ? 'in Sach' : null].filter(Boolean).join(' · ')}
                  </small>
                </span>
                {importing === p.barcode && <span className="spin" />}
              </button>
            ))}
          </div>
          {ext.data?.length === 0 && !ext.loading && <p className="note">No Indian products matched.</p>}
        </section>
      </div>
    </div>
  );
}
