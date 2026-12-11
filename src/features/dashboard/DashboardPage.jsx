import { useEffect, useState } from 'react';
import { Area, AreaChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Boxes, CalendarDays, CircleDollarSign, Package, TrendingUp, TriangleAlert } from 'lucide-react';
import DashboardCard from '../../components/ui/DashboardCard.jsx';
import ProductThumbnail from '../../components/ui/ProductThumbnail.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import apiClient, { apiErrorMessage } from '../../services/apiClient.js';
import { formatAmount, getStockStatus, toProduct } from '../products/productUtils.js';
import { salesComparison, salesPeriods } from './salesComparison.js';

const categoryColors = ['#2563eb', '#14b8a6', '#f59e0b', '#8b5cf6', '#f97316'];
const panelClass = 'rounded-2xl border border-slate-200/80 bg-white shadow-[0_8px_24px_-24px_rgba(15,23,42,0.35)]';

function greetingForTime() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

function formatTransactionDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

function ChartTooltip({ active, payload, label, currency }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-slate-200 bg-white px-3 py-2 shadow-lg">
      <p className="text-[11px] font-semibold text-slate-700">{label}</p>
      {payload.map((entry) => (
        <p key={entry.dataKey} className="mt-1 text-[11px]" style={{ color: entry.color }}>
          {entry.name}: {formatAmount(entry.value, currency)}
        </p>
      ))}
    </div>
  );
}

function ProductTitle({ product }) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <ProductThumbnail product={product} size="sm" />
      <div className="min-w-0">
        <p className="truncate text-xs font-semibold text-slate-800">{product.name}</p>
        <p className="mt-1 text-[10px] text-slate-400">{product.sku}</p>
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const [dashboard, setDashboard] = useState(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const signal = controller.signal;
    Promise.all([
      apiClient.get('/reports/dashboard', { signal }),
      apiClient.get('/reports/inventory', { signal }),
      apiClient.get('/products', { signal, params: { status: 'low_stock', limit: 4, sortBy: 'quantity', sortOrder: 'asc' } }),
      apiClient.get('/reports/top-products', { signal, params: { limit: 5 } }),
    ]).then(([summary, inventory, lowStock, top]) => {
      if (signal.aborted) return;
      const totals = new Map();
      for (const { category, quantity } of inventory.data.data.byCategory) {
        if (quantity > 0) totals.set(category, (totals.get(category) ?? 0) + quantity);
      }
      setDashboard({
        summary: summary.data.data,
        categoryData: Array.from(totals, ([name, value]) => ({ name, value })),
        lowStockProducts: lowStock.data.data.map(toProduct),
        topProducts: top.data.data.map(({ productId, name, sku, quantitySold }) => ({ product: { id: productId, name, sku }, units: quantitySold })),
      });
    }).catch((requestError) => {
      if (!signal.aborted) setError(apiErrorMessage(requestError, 'Could not load your dashboard.'));
    });
    return () => controller.abort();
  }, [attempt]);

  if (error) return <div className="rounded-xl bg-white p-5"><p role="alert" className="text-sm text-slate-700">{error}</p><button type="button" onClick={() => { setError(''); setAttempt((current) => current + 1); }} className="mt-3 text-sm font-semibold text-blue-700">Try again</button></div>;
  if (!dashboard) return <p role="status" className="text-sm text-slate-500">Loading your dashboard…</p>;
  return <Dashboard {...dashboard} />;
}

function Dashboard({ summary, categoryData, lowStockProducts, topProducts }) {
  const { user } = useAuth();
  const [chartMode, setChartMode] = useState('daily');
  const [chartRange, setChartRange] = useState('30');
  const [sales, setSales] = useState(null);
  const [chartAttempt, setChartAttempt] = useState(0);
  const { currency, recentOrders: recentTransactions } = summary;
  const rangeKey = `${chartMode}:${chartRange}:${chartAttempt}`;
  const currentSales = sales?.rangeKey === rangeKey ? sales : null;
  const chartData = currentSales?.rows ?? [];
  const totalSales = chartData.reduce((sum, entry) => sum + entry.revenue, 0);

  useEffect(() => {
    const controller = new AbortController();
    const { dates, params } = salesPeriods(chartMode, Number(chartRange));
    apiClient.get('/reports/sales', { signal: controller.signal, params }).then(({ data }) => {
      if (!controller.signal.aborted) setSales({ rangeKey, rows: salesComparison(data.data, dates, chartMode) });
    }).catch((error) => {
      if (!controller.signal.aborted) setSales({ rangeKey, error: apiErrorMessage(error, 'Could not load sales history.') });
    });
    return () => controller.abort();
  }, [chartMode, chartRange, rangeKey]);

  const chartLabel = chartMode === 'daily' ? `Last ${chartRange} days` : `Last ${chartRange} months`;
  const rangeOptions = chartMode === 'daily'
    ? [['7', 'Last 7 days'], ['30', 'Last 30 days']]
    : [['6', 'Last 6 months'], ['12', 'Last 12 months']];

  return (
    <section aria-labelledby="dashboard-title" className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-blue-700">Workspace overview</p>
          <h2 id="dashboard-title" className="mt-2 text-2xl font-semibold tracking-[-0.04em] text-[#102a43] sm:text-[28px]">{greetingForTime()}, {user.name.split(/\s+/)[0]}</h2>
          <p className="mt-1.5 text-sm text-slate-500">Here’s what’s happening with your inventory today.</p>
        </div>
        <div className="flex items-center gap-2 self-start rounded-xl border border-slate-200 bg-white px-3 py-2 text-[11px] font-medium text-slate-600 sm:self-auto">
          <CalendarDays size={15} className="text-slate-400" aria-hidden="true" />
          <span>{new Date().toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })}</span>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <DashboardCard title="Total Products" value={summary.totalProducts.toLocaleString()} note="Products in your catalog" icon={Package} tone="blue" />
        <DashboardCard title="Total Stock Quantity" value={summary.totalStockQuantity.toLocaleString()} note="Units on hand" icon={Boxes} tone="navy" />
        <DashboardCard title="Total Inventory Value" value={formatAmount(summary.inventoryValue, currency)} note="At purchase cost" icon={CircleDollarSign} tone="green" />
        <DashboardCard title="Total Sales" value={currentSales?.rows ? formatAmount(totalSales, currency) : '—'} note={`Transactions · ${chartLabel.toLowerCase()}`} icon={TrendingUp} tone="blue" />
        <DashboardCard title="Low Stock Items" value={summary.lowStockCount.toLocaleString()} note="At or below reorder level" icon={TriangleAlert} tone="amber" />
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.7fr)_minmax(320px,0.9fr)]">
        <section className={`${panelClass} min-w-0 p-5 sm:p-6`} aria-labelledby="sales-overview-title">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <div className="flex items-center gap-2">
                <h3 id="sales-overview-title" className="text-sm font-semibold text-slate-900">Sales overview</h3>
              </div>
              <p className="mt-1 text-xs text-slate-500">Compare current sales with the previous period.</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded-xl bg-slate-100 p-1" aria-label="Sales chart interval">
                {['daily', 'monthly'].map((mode) => (
                  <button key={mode} type="button" onClick={() => { setChartMode(mode); setChartRange(mode === 'daily' ? '30' : '12'); }} className={`rounded-lg px-3 py-1.5 text-[10px] font-semibold capitalize transition-colors ${chartMode === mode ? 'bg-white text-blue-800 shadow-sm' : 'text-slate-500 hover:text-slate-800'}`} aria-pressed={chartMode === mode}>{mode}</button>
                ))}
              </div>
              <label className="sr-only" htmlFor="sales-range">Sales date range</label>
              <select id="sales-range" value={chartRange} onChange={(event) => setChartRange(event.target.value)} className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-[10px] font-semibold text-slate-600 focus:border-blue-300 focus:outline-none focus:ring-4 focus:ring-blue-100">
                {rangeOptions.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </div>
          </div>
          <div className="mt-5 h-[260px] w-full">
            {chartData.length ? (
              <div className="h-full" role="img" aria-label={`${chartMode} sales comparison chart for ${chartLabel}`}>
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                  <CartesianGrid stroke="#eef2f7" vertical={false} />
                  <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fill: '#94a3b8', fontSize: 10 }} minTickGap={20} />
                  <YAxis axisLine={false} tickLine={false} tick={{ fill: '#94a3b8', fontSize: 10 }} tickFormatter={(value) => value >= 1000 ? `${Math.round(value / 1000)}k` : value} />
                  <Tooltip content={<ChartTooltip currency={currency} />} />
                  <Legend wrapperStyle={{ fontSize: 10, color: '#64748b', paddingTop: 8 }} />
                  <Area type="monotone" dataKey="revenue" name="Current period" stroke="#2563eb" strokeWidth={2.5} fill="#dbeafe" fillOpacity={0.6} activeDot={{ r: 4 }} />
                  <Area type="monotone" dataKey="previous" name="Previous period" stroke="#94a3b8" strokeWidth={2} strokeDasharray="5 4" fill="#f1f5f9" fillOpacity={0.35} activeDot={{ r: 3 }} />
                </AreaChart>
              </ResponsiveContainer>
              </div>
            ) : <div className="grid h-full content-center justify-items-center gap-2 text-xs text-slate-500">
              {currentSales?.error ? <><p role="alert">{currentSales.error}</p><button type="button" className="font-semibold text-blue-700" onClick={() => setChartAttempt((current) => current + 1)}>Try again</button></> : <p role="status">{currentSales ? 'No sales data for this range.' : 'Loading sales…'}</p>}
            </div>}
          </div>
        </section>

        <section className={`${panelClass} p-5 sm:p-6`} aria-labelledby="category-chart-title">
          <div>
            <h3 id="category-chart-title" className="text-sm font-semibold text-slate-900">Inventory by category</h3>
            <p className="mt-1 text-xs text-slate-500">Units on hand across your catalog.</p>
          </div>
          {categoryData.length ? (
            <div className="mt-3 grid grid-cols-[150px_minmax(0,1fr)] items-center gap-2 sm:grid-cols-[165px_minmax(0,1fr)]">
              <div className="h-[180px]" role="img" aria-label="Inventory quantity by category donut chart">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={categoryData} dataKey="value" nameKey="name" innerRadius={48} outerRadius={68} paddingAngle={3} stroke="none">
                      {categoryData.map((entry, index) => <Cell key={entry.name} fill={categoryColors[index % categoryColors.length]} />)}
                    </Pie>
                    <Tooltip formatter={(value) => [`${value} units`, 'On hand']} contentStyle={{ borderRadius: 12, borderColor: '#e2e8f0', fontSize: 11 }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <ul className="space-y-3" aria-label="Category inventory totals">
                {categoryData.map((category, index) => (
                  <li key={category.name} className="flex items-start gap-2">
                    <span className="mt-1 size-2 shrink-0 rounded-sm" style={{ backgroundColor: categoryColors[index % categoryColors.length] }} aria-hidden="true" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[10px] font-medium text-slate-600">{category.name}</span>
                      <span className="mt-0.5 block text-xs font-semibold tabular-nums text-slate-800">{category.value.toLocaleString()} <span className="font-normal text-slate-400">units</span></span>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ) : <div className="grid h-[210px] place-items-center text-xs text-slate-500">Add products to see category distribution.</div>}
        </section>
      </div>

      <section className={`${panelClass} overflow-hidden`} aria-labelledby="recent-transactions-title">
        <div className="flex items-center justify-between gap-3 px-5 py-4 sm:px-6">
          <div>
            <h3 id="recent-transactions-title" className="text-sm font-semibold text-slate-900">Recent transactions</h3>
            <p className="mt-1 text-xs text-slate-500">Latest sales and purchases.</p>
          </div>
          <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-semibold text-slate-600">{recentTransactions.length} records</span>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-[720px] w-full text-left text-xs">
            <thead className="bg-slate-50 text-[9px] font-semibold uppercase tracking-[0.12em] text-slate-500">
              <tr><th scope="col" className="px-5 py-3 sm:px-6">Reference</th><th scope="col" className="px-4 py-3">Type</th><th scope="col" className="px-4 py-3">Date</th><th scope="col" className="px-4 py-3">Amount</th><th scope="col" className="px-4 py-3">Status</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {recentTransactions.map((transaction) => (
                <tr key={transaction.id} className="hover:bg-slate-50/70">
                  <td className="px-5 py-3.5 font-semibold text-slate-800 sm:px-6">{transaction.reference}</td>
                  <td className="px-4 py-3.5"><span className={`rounded-full px-2 py-1 text-[10px] font-semibold capitalize ${transaction.type === 'sale' ? 'bg-blue-50 text-blue-700' : 'bg-violet-50 text-violet-700'}`}>{transaction.type}</span></td>
                  <td className="px-4 py-3.5 text-slate-500">{formatTransactionDate(transaction.date)}</td>
                  <td className="px-4 py-3.5 font-semibold tabular-nums text-slate-800">{formatAmount(transaction.amount, transaction.currency)}</td>
                  <td className="px-4 py-3.5"><span className="rounded-full bg-slate-100 px-2 py-1 text-[10px] font-medium capitalize text-slate-700">{transaction.status ?? 'completed'}</span></td>
                </tr>
              ))}
              {!recentTransactions.length && <tr><td colSpan="5" className="px-6 py-10 text-center text-xs text-slate-500">Transactions will appear here when available.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>

      <div className="grid gap-5 xl:grid-cols-2">
        <section className={`${panelClass} overflow-hidden`} aria-labelledby="low-stock-title">
          <div className="flex items-start justify-between gap-3 px-5 py-4 sm:px-6">
            <div>
              <h3 id="low-stock-title" className="text-sm font-semibold text-slate-900">Low-stock products</h3>
              <p className="mt-1 text-xs text-slate-500">Items at or below their reorder threshold.</p>
            </div>
            <span className="rounded-full bg-amber-50 px-2.5 py-1 text-[10px] font-semibold text-amber-800">{summary.lowStockCount} items</span>
          </div>
          <div className="divide-y divide-slate-100 px-5 sm:px-6">
            {lowStockProducts.slice(0, 4).map((product) => {
              const status = getStockStatus(product);
              return (
                <div key={product.id} className="flex items-center justify-between gap-3 py-3.5">
                  <ProductTitle product={product} />
                  <div className="shrink-0 text-right">
                    <p className="text-xs font-semibold tabular-nums text-slate-800">{product.stockOnHand} <span className="font-normal text-slate-400">left</span></p>
                    <span className={`mt-1 inline-flex rounded-full px-2 py-0.5 text-[9px] font-semibold ${status.className}`}>{status.label}</span>
                  </div>
                </div>
              );
            })}
            {!lowStockProducts.length && <p className="py-8 text-center text-xs text-slate-500">No products are below their reorder level.</p>}
          </div>
        </section>

        <section className={`${panelClass} overflow-hidden`} aria-labelledby="top-products-title">
          <div className="flex items-start justify-between gap-3 px-5 py-4 sm:px-6">
            <div>
              <h3 id="top-products-title" className="text-sm font-semibold text-slate-900">Top-selling products</h3>
              <p className="mt-1 text-xs text-slate-500">Ranked by units sold.</p>
            </div>
            <TrendingUp size={17} className="text-blue-600" aria-hidden="true" />
          </div>
          <div className="divide-y divide-slate-100 px-5 sm:px-6">
            {topProducts.map(({ product, units }, index) => (
              <div key={product.id} className="flex items-center gap-3 py-3.5">
                <span className="grid size-6 shrink-0 place-items-center rounded-full bg-slate-100 text-[10px] font-bold text-slate-600">{index + 1}</span>
                <ProductTitle product={product} />
                <span className="ml-auto shrink-0 text-xs font-semibold tabular-nums text-slate-700">{units} <span className="font-normal text-slate-400">units</span></span>
              </div>
            ))}
            {!topProducts.length && <p className="py-8 text-center text-xs text-slate-500">Sales data will populate this list.</p>}
          </div>
        </section>
      </div>
    </section>
  );
}
