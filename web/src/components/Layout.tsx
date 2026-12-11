import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useState, type FormEvent } from 'react';

export function Layout() {
  const nav = useNavigate();
  const [q, setQ] = useState('');
  const search = (e: FormEvent) => {
    e.preventDefault();
    if (q.trim()) nav(`/search?q=${encodeURIComponent(q.trim())}`);
  };
  return (
    <>
      <header className="top">
        <div className="wrap bar">
          <NavLink to="/" className="brand" aria-label="Sach home">Sach</NavLink>
          <form className="find" role="search" onSubmit={search}>
            <input id="site-search" type="search" placeholder="Search products or brands" aria-label="Search products" value={q} onChange={(e) => setQ(e.target.value)} />
          </form>
          <nav>
            <NavLink to="/aisles">Aisles</NavLink>
            <NavLink to="/add">Add a product</NavLink>
            <NavLink to="/how">How it scores</NavLink>
          </nav>
        </div>
      </header>
      <main>
        <Outlet />
      </main>
      <footer className="band foot">
        <div className="wrap">
          <p>
            Independent: the score is the same for every brand, with no ads and no money from food companies. Barcode data from{' '}
            <a href="https://in.openfoodfacts.org" target="_blank" rel="noreferrer">Open Food Facts</a> (ODbL), label photos read by Claude.
            Not medical advice; for diabetes or heart conditions, follow your doctor or dietitian.
          </p>
        </div>
      </footer>
    </>
  );
}
