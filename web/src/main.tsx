import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter, Link, RouterProvider } from 'react-router-dom';
import { AppState } from './state.tsx';
import { Layout } from './components/Layout.tsx';
import { Home } from './pages/Home.tsx';
import { ProductPage } from './pages/ProductPage.tsx';
import { BarcodePage } from './pages/BarcodePage.tsx';
import { SearchPage } from './pages/SearchPage.tsx';
import { AislesPage } from './pages/AislesPage.tsx';
import { EditPage } from './pages/EditPage.tsx';
import { HowPage } from './pages/HowPage.tsx';
import './styles.css';

const NotFound = () => (
  <div className="band wrap narrow">
    <h1 className="h1s">Page not found</h1>
    <Link className="btn" to="/">Back to scanning</Link>
  </div>
);

const router = createBrowserRouter([
  {
    element: <Layout />,
    errorElement: <NotFound />,
    children: [
      { path: '/', element: <Home /> },
      { path: '/product/:id', element: <ProductPage /> },
      { path: '/product/:id/edit', element: <EditPage /> },
      { path: '/barcode/:code', element: <BarcodePage /> },
      { path: '/search', element: <SearchPage /> },
      { path: '/aisles', element: <AislesPage /> },
      { path: '/add', element: <EditPage /> },
      { path: '/how', element: <HowPage /> },
      { path: '*', element: <NotFound /> },
    ],
  },
]);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AppState>
      <RouterProvider router={router} />
    </AppState>
  </StrictMode>,
);
