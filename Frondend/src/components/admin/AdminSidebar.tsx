import { useState } from 'react'
import { NavLink, useLocation, useNavigate } from 'react-router-dom'
import {
  BarChart3,
  Bell,
  Box,
  ChevronDown,
  ChevronLeft,
  FileText,
  FolderTree,
  Headset,
  Home,
  KeyRound,
  Layers,
  LayoutPanelLeft,
  Package,
  Percent,
  ShoppingCart,
  Sliders,
  SlidersHorizontal,
  Tag,
  Ticket,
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

const supportSubItems = [
  { to: '/admin/support/settings', label: 'AI Settings & Controls', icon: SlidersHorizontal },
  { to: '/admin/support/api-key', label: 'API Key Management', icon: KeyRound },
  { to: '/admin/support/tickets', label: 'Ticket History', icon: Ticket },
]

export function AdminSidebar({ mobileOpen, onClose, collapsed, onToggleCollapsed }: AdminSidebarProps) {
  const { user } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const isSupportRoute = location.pathname.startsWith('/admin/support')
  const [supportExpanded, setSupportExpanded] = useState(isSupportRoute)
  const isSupportOpen = supportExpanded || isSupportRoute
  const items = navItems.filter((item) => !item.superadminOnly || isSuperAdminRole(user?.role))

  const handleDesktopSupportToggle = () => {
    if (collapsed) {
      onToggleCollapsed()
      setSupportExpanded(true)
      if (!isSupportRoute) {
        navigate('/admin/support/settings')
      }
      return
    }
    setSupportExpanded((prev) => !prev)
  }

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

        <nav className="custom-scrollbar flex-1 space-y-1 overflow-y-auto pr-0.5">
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

          {/* Expandable Support System parent menu */}
          <div className="pt-1">
            <button
              type="button"
              aria-expanded={!collapsed && isSupportOpen}
              title={collapsed ? 'Support System' : undefined}
              onClick={handleDesktopSupportToggle}
              className={`flex w-full items-center rounded-3xl py-2.5 text-sm font-medium transition-all duration-200 ${
                collapsed ? 'justify-center px-0' : 'justify-between gap-3 px-3'
              } ${
                isSupportRoute
                  ? 'bg-slate-900/10 text-slate-950 dark:bg-slate-800 dark:text-white'
                  : 'text-slate-700 hover:bg-slate-200 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white'
              }`}
            >
              <span className="flex min-w-0 items-center gap-3">
                <Headset size={18} className="shrink-0" />
                <span className={collapsed ? 'sr-only' : 'truncate whitespace-nowrap'}>
                  Support System
                </span>
              </span>
              {!collapsed ? (
                <ChevronDown
                  size={15}
                  className={`shrink-0 transition-transform duration-200 ${isSupportOpen ? 'rotate-180' : ''}`}
                />
              ) : null}
            </button>

            {!collapsed && isSupportOpen ? (
              <div className="mt-1 ml-4 space-y-1 border-l border-slate-200 pl-3 dark:border-slate-800">
                {supportSubItems.map((sub) => {
                  const SubIcon = sub.icon
                  return (
                    <NavLink
                      key={sub.to}
                      to={sub.to}
                      className={({ isActive }) =>
                        `flex items-center gap-2.5 rounded-2xl px-3 py-2 text-xs font-medium transition-all duration-200 ${
                          isActive
                            ? 'bg-slate-900 text-white shadow-sm dark:bg-slate-100 dark:text-slate-950'
                            : 'text-slate-600 hover:bg-slate-100 hover:text-slate-950 dark:text-slate-400 dark:hover:bg-slate-800/80 dark:hover:text-white'
                        }`
                      }
                    >
                      <SubIcon size={15} className="shrink-0" />
                      <span className="truncate">{sub.label}</span>
                    </NavLink>
                  )
                })}
              </div>
            ) : null}
          </div>
        </nav>
      </aside>

      {/* Mobile Drawer */}
      <div className={`fixed inset-0 z-40 md:hidden ${mobileOpen ? 'pointer-events-auto' : 'pointer-events-none'}`}>
        <div
          className={`absolute inset-0 bg-slate-900/50 transition-opacity ${mobileOpen ? 'opacity-100' : 'opacity-0'}`}
          onClick={onClose}
        />
        <aside
          className={`relative z-50 flex h-full w-72 flex-col overflow-hidden bg-white p-6 shadow-2xl transition-transform duration-300 dark:bg-slate-950 ${
            mobileOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          <div className="mb-6 flex items-center justify-between">
            <div>
              <p className="text-xs uppercase tracking-[0.35em] text-slate-600 dark:text-slate-400">SIORA</p>
              <h2 className="mt-2 text-xl font-semibold tracking-tight text-slate-950 dark:text-slate-100">Admin Menu</h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="rounded-full p-2 text-slate-600 transition hover:bg-slate-200 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
            >
              <ChevronLeft size={18} />
            </button>
          </div>
          <nav className="custom-scrollbar flex flex-1 flex-col gap-1.5 overflow-y-auto pr-1">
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

            <div className="pt-1">
              <button
                type="button"
                aria-expanded={isSupportOpen}
                onClick={() => setSupportExpanded((prev) => !prev)}
                className={`flex w-full items-center justify-between gap-3 rounded-3xl px-4 py-3 text-sm font-medium transition-all duration-200 ${
                  isSupportRoute
                    ? 'bg-slate-900/10 text-slate-950 dark:bg-slate-800 dark:text-white'
                    : 'text-slate-700 hover:bg-slate-200 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Headset size={18} />
                  Support System
                </span>
                <ChevronDown
                  size={16}
                  className={`transition-transform duration-200 ${isSupportOpen ? 'rotate-180' : ''}`}
                />
              </button>

              {isSupportOpen ? (
                <div className="mt-1 ml-5 space-y-1 border-l border-slate-200 pl-3 dark:border-slate-800">
                  {supportSubItems.map((sub) => {
                    const SubIcon = sub.icon
                    return (
                      <NavLink
                        key={sub.to}
                        to={sub.to}
                        onClick={onClose}
                        className={({ isActive }) =>
                          `flex items-center gap-2.5 rounded-2xl px-3 py-2.5 text-xs font-medium transition-all duration-200 ${
                            isActive
                              ? 'bg-slate-900 text-white shadow-sm dark:bg-slate-100 dark:text-slate-950'
                              : 'text-slate-600 hover:bg-slate-100 hover:text-slate-950 dark:text-slate-400 dark:hover:bg-slate-800/80 dark:hover:text-white'
                          }`
                        }
                      >
                        <SubIcon size={15} />
                        {sub.label}
                      </NavLink>
                    )
                  })}
                </div>
              ) : null}
            </div>
          </nav>
        </aside>
      </div>
    </>
  )
}
