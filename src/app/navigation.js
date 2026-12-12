import {
  BarChart3,
  Boxes,
  ClipboardList,
  LayoutDashboard,
  Package,
  Settings,
  ShoppingCart,
  Tags,
  Truck,
} from 'lucide-react';

export const appRoutes = [
  { path: '/dashboard', title: 'Dashboard', description: 'Your inventory workspace at a glance.', icon: LayoutDashboard, group: 'workspace', managementOnly: true },
  { path: '/products', title: 'Products', description: 'Manage your catalog, pricing, and product details.', icon: Package, group: 'workspace' },
  { path: '/categories', title: 'Categories', description: 'Organize products into clear, useful groups.', icon: Tags, group: 'workspace' },
  { path: '/inventory', title: 'Inventory', description: 'Review on-hand quantities and stock activity.', icon: Boxes, group: 'workspace' },
  { path: '/suppliers', title: 'Suppliers', description: 'Keep supplier details organized in one place.', icon: Truck, group: 'operations' },
  { path: '/purchases', title: 'Purchases', description: 'Track incoming orders and supplier purchases.', icon: ClipboardList, group: 'operations' },
  { path: '/sales', title: 'Sales', description: 'Review sales activity and transaction records.', icon: ShoppingCart, group: 'operations' },
  { path: '/reports', title: 'Reports', description: 'Explore sales and inventory reporting.', icon: BarChart3, group: 'insights', managementOnly: true },
  { path: '/settings', title: 'Settings', description: 'Manage workspace preferences and profile details.', icon: Settings, group: 'insights' },
];

export function canOpenRoute(route, role) {
  return !route.managementOnly || role === 'owner' || role === 'manager';
}

