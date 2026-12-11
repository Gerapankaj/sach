import { Link } from 'react-router-dom';
import { api } from '../api.ts';
import { useLoad } from '../useLoad.ts';
import { useAppState } from '../state.tsx';
import { PersonaPicker, ProductTile, Status } from '../components/bits.tsx';
import { ScanPanel } from '../components/ScanPanel.tsx';
import { ProductReport } from '../components/ProductReport.tsx';

export function Home() {
  const { recent } = useAppState();
  const shelf = useLoad(() => api.list({ sort: 'popular', limit: 24 }), []);
  const featuredId = recent[0]?.id;
  const featured = useLoad(
    () => (featuredId ? api.get(featuredId) : api.list({ q: 'Multigrain cream biscuit', limit: 1 }).then((r) => r.items[0])),
    [featuredId],
  );

  return (
    <>
      <section className="band hero">
        <div className="wrap">
          <h1>What the back of the pack really says</h1>
          <p className="lede">
            Scan the barcode or snap the back of the pack. Get a score out of 100, the red warning labels India's packs don't carry yet, a check of
            the claims on the front, and a better pick from the same aisle.
          </p>
          <PersonaPicker />
        </div>
      </section>

      <div className="band grid wrap">
        <div>
          <ScanPanel />
          {recent.length > 0 && (
            <>
              <h3>Your recent scans</h3>
              <div className="tiles">
                {recent.slice(0, 6).map((r) => <ProductTile key={r.id} id={r.id} name={r.name} score={r.score} />)}
              </div>
            </>
          )}
          <h3>On the shelf</h3>
          {shelf.error && <Status text={shelf.error.message} error />}
          <div className="tiles">
            {shelf.data?.items.map((p) => <ProductTile key={p.id} id={p.id} name={p.name} brand={p.brand} score={p.score} />)}
          </div>
          <p className="note">
            Products without a brand are sample pack profiles for the demo. <Link to="/aisles">Browse all aisles</Link>.
          </p>
        </div>
        <div className="card">
          {featured.data ? (
            <ProductReport product={featured.data}>
              <p className="note">
                {featuredId ? 'Your last scan.' : 'A sample product.'} <Link to={`/product/${featured.data.id}`}>Open the full page</Link> for better picks.
              </p>
            </ProductReport>
          ) : (
            <Status text={featured.error?.message ?? 'Loading…'} error={!!featured.error} busy={featured.loading} />
          )}
        </div>
      </div>
    </>
  );
}
