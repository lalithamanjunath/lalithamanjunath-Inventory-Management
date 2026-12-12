import { useState } from 'react';
import { Outlet } from 'react-router-dom';
import Sidebar from './Sidebar.jsx';
import Topbar from './Topbar.jsx';

export default function AppLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  return (
    <div className="min-h-screen bg-[#f4f7fb]">
      <Sidebar
        open={sidebarOpen}
        collapsed={sidebarCollapsed}
        onClose={() => setSidebarOpen(false)}
        onToggleCollapse={() => setSidebarCollapsed((value) => !value)}
      />
      <div className={`min-h-screen transition-[margin] duration-200 ${sidebarCollapsed ? 'md:ml-[76px]' : 'md:ml-[264px]'}`}>
        <Topbar onMenuClick={() => setSidebarOpen(true)} />
        <main className="mx-auto w-full max-w-[1600px] px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
          <Outlet />
        </main>
        <footer className="mx-4 flex flex-col gap-1 border-t border-slate-200/70 px-1 py-4 text-[10px] text-slate-400 sm:mx-6 sm:flex-row sm:items-center sm:justify-between lg:mx-8">
          <span>Stockroom Inventory Workspace</span>
        </footer>
      </div>
    </div>
  );
}
