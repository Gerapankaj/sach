import { useEffect } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../api.ts';
import { useLoad } from '../useLoad.ts';
import { Status } from '../components/bits.tsx';

/** Resolves a barcode through our database, then Open Food Facts, and opens the product. */
export function BarcodePage() {
  const code = useParams().code ?? '';
  const nav = useNavigate();
  const r = useLoad(() => api.barcode(code), [code]);

  useEffect(() => {
    if (r.data) nav(`/product/${r.data.product.id}`, { replace: true });
  }, [r.data, nav]);

  if (r.error?.status === 404)
    return (
      <div className="band wrap narrow">
        <h2>Not in any database yet</h2>
        <p className="lede">
          Barcode {code} isn't in Sach or Open Food Facts. Most Indian packs aren't yet. Add it once and everyone who scans it after you gets the
          score.
        </p>
        <div className="row">
          <Link className="btn primary" to={`/add?barcode=${code}`}>Add this product</Link>
          <Link className="btn" to="/">Scan another</Link>
        </div>
      </div>
    );

  return (
    <div className="band wrap narrow">
      <Status text={r.error ? r.error.message : `Looking up ${code}…`} error={!!r.error} busy={!r.error} />
      {r.error && <Link className="btn" to={`/add?barcode=${code}`}>Add it yourself</Link>}
    </div>
  );
}
