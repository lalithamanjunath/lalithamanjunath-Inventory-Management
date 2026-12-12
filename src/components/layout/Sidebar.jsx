import { Boxes, ChevronRight, PanelLeftClose, PanelLeftOpen, X } from 'lucide-react';
import { NavLink } from 'react-router-dom';
import { appRoutes, canOpenRoute } from '../../app/navigation.js';
import { useAuth } from '../../context/AuthContext.jsx';

const groupLabels = {
  workspace: 'Workspace',
  operations: 'Operations',
  insights: 'Insights',
};

const groupOrder = ['workspace', 'operations', 'insights'];

export default function Sidebar({ open, collapsed, onClose, onToggleCollapse }) {
  const { user } = useAuth();
  return (
    <>
      {open && (
        <button
          type="button"
          aria-label="Close navigation"
          className="fixed inset-0 z-30 bg-slate-950/35 md:hidden"
          onClick={onClose}
        />
      )}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-[264px] flex-col border-r border-slate-200/80 bg-white transition-[width,transform] duration-200 md:translate-x-0 ${collapsed ? 'md:w-[76px]' : 'md:w-[264px]'} ${open ? 'translate-x-0' : '-translate-x-full'}`}
        aria-label="Main navigation"
      >
        <div className={`flex h-[76px] items-center border-b border-slate-100 px-5 ${collapsed ? 'md:justify-center md:px-3' : 'justify-between'}`}>
          <NavLink to="/" className="flex min-w-0 items-center gap-3" onClick={onClose} aria-label="Stockroom home">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#102a43] text-white shadow-sm shadow-blue-950/15">
              <Boxes size={21} strokeWidth={1.8} aria-hidden="true" />
            </span>
            <span className={collapsed ? 'md:hidden' : ''}>
              <span className="block text-[15px] font-bold tracking-[-0.03em] text-[#102a43]">Stockroom</span>
              <span className="mt-0.5 block whitespace-nowrap text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-400">Inventory workspace</span>
            </span>
          </NavLink>
          <button
            type="button"
            className="ml-2 hidden rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-800 md:inline-flex"
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            onClick={onToggleCollapse}
          >
            {collapsed ? <PanelLeftOpen size={17} aria-hidden="true" /> : <PanelLeftClose size={17} aria-hidden="true" />}
          </button>
          <button type="button" className="ml-auto rounded-lg p-2 text-slate-500 hover:bg-slate-100 md:hidden" aria-label="Close sidebar" onClick={onClose}>
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <nav className={`flex-1 overflow-y-auto py-5 ${collapsed ? 'md:px-2' : 'px-3'}`}>
          {groupOrder.map((group) => {
            const links = appRoutes.filter((route) => route.group === group && canOpenRoute(route, user.role));
            return (
              <div className="mb-6" key={group}>
                <p className={`mb-2 px-3 text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400 ${collapsed ? 'md:hidden' : ''}`}>{groupLabels[group]}</p>
                <div className="space-y-1">
                  {links.map(({ path, title, icon: Icon }) => (
                    <NavLink
                      key={path}
                      to={path}
                      onClick={onClose}
                      title={collapsed ? title : undefined}
                      aria-label={collapsed ? title : undefined}
                      className={({ isActive }) => `group relative flex min-h-10 items-center gap-3 rounded-xl px-3 text-[13px] font-medium transition-colors ${collapsed ? 'md:justify-center md:px-0' : ''} ${isActive ? 'bg-blue-50 text-blue-800 before:absolute before:bottom-2 before:left-0 before:top-2 before:w-[3px] before:rounded-r-full before:bg-blue-600' : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'}`}
                    >
                      {({ isActive }) => (
                        <>
                          <Icon size={17} strokeWidth={isActive ? 2.2 : 1.8} className={`shrink-0 ${isActive ? 'text-blue-700' : 'text-slate-400 group-hover:text-slate-600'}`} aria-hidden="true" />
                          <span className={`flex-1 ${collapsed ? 'md:hidden' : ''}`}>{title}</span>
                          {isActive && <ChevronRight size={14} className={`text-blue-500 ${collapsed ? 'md:hidden' : ''}`} aria-hidden="true" />}
                        </>
                      )}
                    </NavLink>
                  ))}
                </div>
              </div>
            );
          })}
        </nav>

        <div className={`border-t border-slate-100 p-4 ${collapsed ? 'md:p-3' : ''}`}>
          <div className={`rounded-xl bg-slate-50 p-3.5 ${collapsed ? 'md:flex md:justify-center md:px-0 md:py-3' : ''}`} title={collapsed ? user.businessName : undefined}>
            <div className={`flex items-center gap-2 ${collapsed ? 'md:justify-center' : ''}`}>
              <span className="size-2 shrink-0 rounded-full bg-emerald-500" aria-hidden="true" />
              <span className={`truncate text-xs font-semibold text-slate-700 ${collapsed ? 'md:hidden' : ''}`}>{user.businessName || 'Workspace'}</span>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
}
