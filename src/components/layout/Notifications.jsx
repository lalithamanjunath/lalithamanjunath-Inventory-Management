import { Bell } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useRequest } from '../../hooks/useRequest.js';
import apiClient from '../../services/apiClient.js';
import { dateTime } from '../../features/orders/orderFields.js';
import { RequestState, textButton } from '../ui/WorkspaceSection.jsx';

async function loadNotifications(signal) {
  const [stock, activity] = await Promise.all([
    apiClient.get('/inventory', { signal, params: { status: 'low_stock', limit: 5, sortBy: 'quantity', sortOrder: 'asc' } }),
    apiClient.get('/inventory/movements', { signal, params: { limit: 5, sortBy: 'createdAt' } }),
  ]);
  return { alerts: stock.data.data, alertCount: stock.data.pagination.total, activity: activity.data.data };
}

export default function Notifications({ open, onToggle, onClose }) {
  const request = useRequest(open ? loadNotifications : null, 'Could not load notifications.');
  return (
    <div className="relative">
      <button
        type="button"
        className={`grid size-10 place-items-center rounded-xl border transition-colors ${open ? 'border-blue-200 bg-blue-50 text-blue-700' : 'border-transparent text-slate-500 hover:bg-slate-100'}`}
        onClick={onToggle}
        aria-label="Notifications"
        aria-expanded={open}
        aria-controls={open ? 'workspace-notifications' : undefined}
      >
        <Bell size={18} aria-hidden="true" />
      </button>
      {open && (
        <section id="workspace-notifications" aria-label="Notifications" onKeyDown={(event) => { if (event.key === 'Escape') onClose(); }}
          className="fixed inset-x-4 top-16 z-30 max-h-[70vh] space-y-4 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-4 shadow-xl shadow-slate-900/10 sm:absolute sm:left-auto sm:right-0 sm:top-12 sm:w-80">
          <h2 className="text-sm font-semibold text-slate-900">Notifications</h2>
          {request.data ? (
            <>
              <div className="space-y-2">
                <h3 className="text-xs font-semibold text-slate-800">Low stock · {request.data.alertCount}</h3>
                {request.data.alerts.length ? (
                  <ul className="divide-y divide-slate-100 text-xs">
                    {request.data.alerts.map((item) => (
                      <li className="flex justify-between gap-3 py-2" key={item.id}>
                        <span className="text-slate-800">{item.name}</span>
                        <span className="shrink-0 font-semibold text-amber-800">{item.quantity === 0 ? 'Out of stock' : `${item.quantity} on hand`}</span>
                      </li>
                    ))}
                  </ul>
                ) : <p className="text-xs text-slate-500">All active products are above their minimum.</p>}
                <Link to="/inventory?status=low_stock" className={textButton} onClick={onClose}>View low-stock inventory</Link>
              </div>
              <div className="space-y-2 border-t border-slate-100 pt-3">
                <h3 className="text-xs font-semibold text-slate-800">Recent activity</h3>
                {request.data.activity.length ? (
                  <ul className="divide-y divide-slate-100 text-xs">
                    {request.data.activity.map((item) => (
                      <li className="space-y-1 py-2" key={item.id}>
                        <p className="font-semibold text-slate-800">{item.productName || item.sku || 'Product'} · {item.newStock > item.previousStock ? '+' : '−'}{item.quantity}</p>
                        <p className="break-words text-slate-500">{item.reason || 'Stock updated'} · {dateTime.format(new Date(item.createdAt))}</p>
                      </li>
                    ))}
                  </ul>
                ) : <p className="text-xs text-slate-500">No recent stock activity.</p>}
              </div>
            </>
          ) : <RequestState request={request} />}
        </section>
      )}
    </div>
  );
}
