import { NavLink } from 'react-router-dom'
import {
  BarChart3,
  Box,
  ChevronLeft,
  FileText,
  FolderTree,
  Home,
  Layers,
  LayoutPanelLeft,
  Package,
  Bell,
  Percent,
  ShoppingCart,
  Sliders,
  Tag,
  Truck,
  Users,
} from 'lucide-react'

import { useAuth } from '../../context/AuthContext'
import { isSuperAdminRole } from '../../utils/auth'

interface AdminSidebarProps {
  mobileOpen: boolean
  onClose: () => void
  collapsed: boolean
  onToggleCollapsed: () => void
}

const navItems = [
  { to: '/admin/dashboard', label: 'Dashboard', icon: Home },
  { to: '/admin/products', label: 'Products', icon: Package },
  { to: '/admin/variants', label: 'Variants', icon: Sliders },
  { to: '/admin/categories', label: 'Categories', icon: FolderTree },
  { to: '/admin/brands', label: 'Brands', icon: Tag },
  { to: '/admin/collections', label: 'Collections', icon: Layers },
  { to: '/admin/inventory', label: 'Inventory', icon: Box },
  { to: '/admin/orders', label: 'Orders', icon: ShoppingCart },
  { to: '/admin/notifications', label: 'Notifications', icon: Bell },
  { to: '/admin/customers', label: 'Customers', icon: Users },
  { to: '/admin/admins', label: 'Admins', icon: Users, superadminOnly: true },
  { to: '/admin/coupons', label: 'Discounts', icon: Percent },
  { to: '/admin/delivery-charges', label: 'Delivery Charges', icon: Truck },
  { to: '/admin/home-page', label: 'Home Page Control', icon: LayoutPanelLeft },
  { to: '/admin/pages', label: 'Pages & Content', icon: FileText },
  { to: '/admin/reports', label: 'Analytics', icon: BarChart3 },
]

export function AdminSidebar({ mobileOpen, onClose, collapsed, onToggleCollapsed }: AdminSidebarProps) {
  const { user } = useAuth()
  const items = navItems.filter((item) => !item.superadminOnly || isSuperAdminRole(user?.role))
  return (
    <>
      <aside
        className={`hidden shrink-0 flex-col border-r border-slate-300 bg-white p-5 text-slate-900 transition-[width] duration-300 ease-out dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100 md:flex ${
          collapsed ? 'w-20' : 'w-64'
        }`}
      >
        <div className={`mb-8 flex items-center ${collapsed ? 'flex-col gap-4' : 'justify-between gap-4'}`}>
          <div className={collapsed ? 'text-center' : ''}>
            <p className="text-sm uppercase tracking-[0.4em] text-slate-600 dark:text-slate-400">SIORA</p>
            {!collapsed ? (
              <h1 className="mt-2 text-2xl font-semibold tracking-tight">Admin Studio</h1>
            ) : null}
          </div>
          <button
            type="button"
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            onClick={onToggleCollapsed}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-slate-300 text-slate-600 transition hover:border-slate-300 hover:bg-slate-200 hover:text-slate-950 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <ChevronLeft
              size={16}
              className={`transition-transform duration-300 ${collapsed ? 'rotate-180' : ''}`}
            />
          </button>
        </div>
        <nav className="space-y-1">
          {items.map((item) => {
            const Icon = item.icon
            return (
              <NavLink
                key={item.to}
                to={item.to}
                title={collapsed ? item.label : undefined}
                className={({ isActive }) =>
                  `flex items-center rounded-3xl py-2.5 text-sm font-medium transition-all duration-200 ${
                    collapsed ? 'justify-center px-0' : 'gap-3 px-3'
                  } ${
                    isActive
                      ? 'bg-slate-900 text-white shadow-lg shadow-slate-900/10 dark:bg-slate-100 dark:text-slate-950'
                      : 'text-slate-700 hover:bg-slate-200 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white'
                  }`
                }
              >
                <Icon size={18} className="shrink-0" />
                <span className={collapsed ? 'sr-only' : 'truncate whitespace-nowrap'}>
                  {item.label}
                </span>
              </NavLink>
            )
          })}
        </nav>
      </aside>

      <div className={`fixed inset-0 z-40 md:hidden ${mobileOpen ? 'pointer-events-auto' : 'pointer-events-none'}`}>
        <div
          className={`absolute inset-0 bg-slate-900/50 transition-opacity ${mobileOpen ? 'opacity-100' : 'opacity-0'}`}
          onClick={onClose}
        />
        <aside
          className={`relative z-50 h-full w-72 overflow-hidden bg-white p-6 shadow-2xl transition-transform duration-300 dark:bg-slate-950 ${
            mobileOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          <div className="mb-8 flex items-center justify-between">
            <div>
              <p className="text-xs uppercase tracking-[0.35em] text-slate-600 dark:text-slate-400">SIORA</p>
              <h2 className="mt-2 text-xl font-semibold tracking-tight text-slate-950 dark:text-slate-100">Admin Menu</h2>
            </div>
            <button type="button" onClick={onClose} className="rounded-full p-2 text-slate-600 transition hover:bg-slate-200 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white">
              <ChevronLeft size={18} />
            </button>
          </div>
          <nav className="flex flex-col gap-2">
            {items.map((item) => {
              const Icon = item.icon
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  onClick={onClose}
                  className={({ isActive }) =>
                    `flex items-center gap-3 rounded-3xl px-4 py-3 text-sm font-medium transition-all duration-200 ${
                      isActive
                        ? 'bg-slate-900 text-white shadow-lg dark:bg-slate-100 dark:text-slate-950'
                        : 'text-slate-700 hover:bg-slate-200 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white'
                    }`
                  }
                >
                  <Icon size={18} />
                  {item.label}
                </NavLink>
              )
            })}
          </nav>
        </aside>
      </div>
    </>
  )
}
