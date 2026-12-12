import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import AppLayout from '../components/layout/AppLayout.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import AuthPage from '../features/auth/AuthPage.jsx';
import InvitationAcceptPage from '../features/auth/InvitationAcceptPage.jsx';
import { appRoutes, canOpenRoute } from './navigation.js';

const DashboardPage = lazy(() => import('../features/dashboard/DashboardPage.jsx'));
const ProductsPage = lazy(() => import('../features/products/ProductsPage.jsx'));
const DirectoryPage = lazy(() => import('../features/directory/DirectoryPage.jsx'));
const InventoryPage = lazy(() => import('../features/inventory/InventoryPage.jsx'));
const OrdersPage = lazy(() => import('../features/orders/OrdersPage.jsx'));
const ReportsPage = lazy(() => import('../features/reports/ReportsPage.jsx'));
const SettingsPage = lazy(() => import('../features/settings/SettingsPage.jsx'));
const SalesPage = lazy(() => import('../features/sales/SalesPage.jsx'));

const routePages = {
  '/dashboard': <DashboardPage />,
  '/products': <ProductsPage />,
  '/categories': <DirectoryPage key="category" kind="category" />,
  '/inventory': <InventoryPage />,
  '/suppliers': <DirectoryPage key="supplier" kind="supplier" />,
  '/purchases': <OrdersPage key="purchases" purchasing />,
  '/sales': <SalesPage />,
  '/reports': <ReportsPage />,
  '/settings': <SettingsPage />,
};

function NotFoundPage() {
  return (
    <div className="mx-auto max-w-2xl rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
      <p className="text-sm font-semibold uppercase tracking-[0.14em] text-blue-700">Page not found</p>
      <h1 className="mt-3 text-2xl font-semibold text-slate-900">That page isn’t in this workspace.</h1>
      <p className="mt-2 text-sm leading-6 text-slate-500">Use the sidebar to return to an available section.</p>
    </div>
  );
}

function PageLoading() {
  return <div className="grid min-h-64 place-items-center rounded-2xl border border-slate-200 bg-white text-xs font-medium text-slate-500" role="status">Loading page…</div>;
}

function WorkspaceRoutes() {
  const { status, user, message, retry } = useAuth();
  const location = useLocation();
  if (status === 'loading') return <PageLoading />;
  if (status === 'unavailable') return (
    <main className="mx-auto my-12 max-w-lg rounded-2xl border border-slate-200 bg-white p-6">
      <p role="alert" className="text-sm text-slate-700">{message}</p>
      <button type="button" onClick={retry} className="mt-4 text-sm font-semibold text-blue-700">Try again</button>
    </main>
  );

  const defaultRoute = user?.role === 'staff' ? '/products' : '/dashboard';
  const returnTo = location.state?.returnTo ?? defaultRoute;
  return (
      <Routes>
        <Route path="/invite/:token" element={<InvitationAcceptPage />} />
        <Route path="/login" element={user ? <Navigate to={returnTo} replace /> : <AuthPage key="login" mode="login" />} />
        <Route path="/register" element={user ? <Navigate to={returnTo} replace /> : <AuthPage key="register" mode="register" />} />
        <Route element={user ? <AppLayout /> : <Navigate to="/login" replace state={{ returnTo: location.pathname + location.search }} />}>
          <Route index element={<Navigate to={defaultRoute} replace />} />
          {appRoutes.map((route) => (
            <Route key={route.path} path={route.path.slice(1)} element={canOpenRoute(route, user?.role)
              ? <Suspense fallback={<PageLoading />}>{routePages[route.path]}</Suspense>
              : <Navigate to={defaultRoute} replace />} />
          ))}
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
  );
}

export default function AppRoutes() {
  return <BrowserRouter><WorkspaceRoutes /></BrowserRouter>;
}
