import { useCallback, useState } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import DataTable from '../../components/ui/DataTable.jsx';
import DashboardCard from '../../components/ui/DashboardCard.jsx';
import FormInput from '../../components/ui/FormInput.jsx';
import WorkspaceSection, { RequestState } from '../../components/ui/WorkspaceSection.jsx';
import { useRequest } from '../../hooks/useRequest.js';
import apiClient from '../../services/apiClient.js';
import { dateRangeParams, paymentStatuses } from '../orders/orderFields.js';
import { formatAmount } from '../products/productUtils.js';

const today = () => new Date().toISOString().slice(0, 10);
const thirtyDaysAgo = () => new Date(Date.now() - 29 * 86_400_000).toISOString().slice(0, 10);
const loadInventory = (signal) => apiClient.get('/reports/inventory', { signal }).then(({ data }) => data.data);

export default function ReportsPage() {
  const [start, setStart] = useState(thirtyDaysAgo);
  const [end, setEnd] = useState(today);
  const [interval, setInterval] = useState('day');
  const valid = !start || !end || start <= end;
  const loadPeriod = useCallback(async (signal) => {
    const params = dateRangeParams(start, end);
    const [sales, products, purchases] = await Promise.all([
      apiClient.get('/reports/sales', { signal, params: { ...params, interval } }),
      apiClient.get('/reports/top-products', { signal, params }),
      apiClient.get('/reports/purchases', { signal, params }),
    ]);
    return { sales: sales.data.data, products: products.data.data, purchases: purchases.data.data };
  }, [start, end, interval]);
  const period = useRequest(valid ? loadPeriod : null, 'Could not load reports for this date range.');
  const inventory = useRequest(loadInventory, 'Could not load the inventory report.');

  return (
    <div className="space-y-6">
      <WorkspaceSection title="Report period">
        <div className="grid gap-3 sm:grid-cols-3">
          <FormInput label="From (UTC)" type="date" max={end || undefined} value={start} onChange={(event) => setStart(event.target.value)} />
          <FormInput label="Through (UTC)" type="date" min={start || undefined} value={end} onChange={(event) => setEnd(event.target.value)} />
          <FormInput as="select" label="Group sales by" value={interval} onChange={(event) => setInterval(event.target.value)}>
            <option value="day">Day</option><option value="month">Month</option>
          </FormInput>
        </div>
        {!valid && <p role="alert" className="text-sm text-rose-700">Choose an end date on or after the start date.</p>}
      </WorkspaceSection>
      {valid && (period.data ? <PeriodReports {...period.data} interval={interval} /> : <RequestState request={period} />)}
      <WorkspaceSection title="Current inventory valuation">
        {inventory.data ? <InventoryReport report={inventory.data} /> : <RequestState request={inventory} />}
      </WorkspaceSection>
    </div>
  );
}

function PeriodReports({ sales, products, purchases, interval }) {
  const periodFormat = new Intl.DateTimeFormat(undefined, {
    timeZone: 'UTC', month: 'short', year: 'numeric', ...(interval === 'day' && { day: 'numeric' }),
  });
  const rows = sales.map((row) => ({ ...row, label: periodFormat.format(new Date(row.period)), amount: Number(row.totalSales) }));
  const currency = sales[0]?.currency;
  return (
    <>
      <WorkspaceSection title={interval === 'day' ? 'Daily sales' : 'Monthly sales'}>
        {rows.length > 0 && (
          <div className="h-64 min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={rows}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                <XAxis dataKey="label" minTickGap={30} tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip formatter={(value) => [formatAmount(value, currency), 'Sales']} />
                <Bar dataKey="amount" fill="#2563eb" radius={[5, 5, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
        <DataTable rows={rows} getRowKey={(row) => row.period} emptyTitle="No sales in this period" emptyDescription="Sales totals appear once a sale is recorded within this date range." columns={[
          { key: 'label', header: 'Period (UTC)' }, { key: 'transactions', header: 'Transactions' },
          { key: 'totalSales', header: 'Sales', render: (value, row) => formatAmount(value, row.currency) },
        ]} />
      </WorkspaceSection>
      <WorkspaceSection title="Best-selling products">
        <DataTable rows={products} getRowKey={(row) => row.productId} emptyTitle="No products sold in this period" emptyDescription="Products are ranked by units sold." columns={[
          { key: 'name', header: 'Product' }, { key: 'sku', header: 'SKU' }, { key: 'quantitySold', header: 'Units sold' },
          { key: 'revenue', header: 'Sales before tax and discounts', render: (value, row) => formatAmount(value, row.currency) },
        ]} />
      </WorkspaceSection>
      <WorkspaceSection title="Received purchases">
        <DataTable rows={purchases} getRowKey={(row) => `${row.currency}-${row.paymentStatus}`} emptyTitle="No purchases received in this period" emptyDescription="Received purchase totals are grouped by payment status and currency." columns={[
          { key: 'paymentStatus', header: 'Payment status', render: (value) => paymentStatuses[value] ?? value },
          { key: 'purchases', header: 'Purchases' },
          { key: 'totalAmount', header: 'Total', render: (value, row) => formatAmount(value, row.currency) },
        ]} />
      </WorkspaceSection>
    </>
  );
}

function InventoryReport({ report }) {
  return (
    <>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <DashboardCard title="Inventory value" value={formatAmount(report.inventoryValue, report.currency)} />
        <DashboardCard title="Units on hand" value={report.totalStockQuantity} />
        <DashboardCard title="At or below minimum" value={report.lowStockCount} />
        <DashboardCard title="Out of stock" value={report.outOfStockCount} />
      </div>
      <DataTable rows={report.byCategory} getRowKey={(row) => row.categoryId ?? 'uncategorized'} emptyTitle="No inventory to value" emptyDescription="Add active products to see inventory by category." columns={[
        { key: 'category', header: 'Category' }, { key: 'productCount', header: 'Products' },
        { key: 'quantity', header: 'Units' }, { key: 'inventoryValue', header: 'Value at cost', render: (value) => formatAmount(value, report.currency) },
      ]} />
    </>
  );
}
