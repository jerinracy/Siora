import { Outlet } from 'react-router-dom'
import { useMemo, useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { AdminCatalogProvider } from '../context/AdminCatalogContext'
import { NotificationProvider } from '../context/NotificationContext'
import { AdminSidebar } from '../components/admin/AdminSidebar'
import { AdminTopBar } from '../components/admin/AdminTopBar'
import { useAdminSidebar } from '../hooks/useAdminSidebar'

export function AdminLayout() {
  const { user, logout } = useAuth()
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false)
  const { collapsed, toggleCollapsed } = useAdminSidebar()

  const handleCloseSidebar = () => setMobileSidebarOpen(false)
  const sidebarProps = useMemo(
    () => ({
      mobileOpen: mobileSidebarOpen,
      onClose: handleCloseSidebar,
      collapsed,
      onToggleCollapsed: toggleCollapsed,
    }),
    [collapsed, mobileSidebarOpen, toggleCollapsed]
  )

  return (
    <AdminCatalogProvider>
      {/* One notification provider, so the whole dashboard shares a single
          WebSocket connection instead of one socket per page. */}
      <NotificationProvider>
        <div className="min-h-screen bg-slate-100 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
          <div className="relative flex min-h-screen">
            <AdminSidebar {...sidebarProps} />
            <div className="flex min-w-0 flex-1 flex-col">
              <AdminTopBar user={user} onLogout={logout} onOpenSidebar={() => setMobileSidebarOpen(true)} />
              <main className="flex-1 overflow-y-auto px-4 py-6 md:px-8 md:py-8">
                <Outlet />
              </main>
            </div>
          </div>
        </div>
      </NotificationProvider>
    </AdminCatalogProvider>
  )
}
