import { Outlet, useLocation } from 'react-router-dom'
import { Suspense, useMemo, useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { AdminCatalogProvider } from '../context/AdminCatalogContext'
import { NotificationProvider } from '../context/NotificationContext'
import { AdminSidebar } from '../components/admin/AdminSidebar'
import { AdminTopBar } from '../components/admin/AdminTopBar'
import { AdminPageSkeleton } from '../components/ui/Skeleton'
import { useAdminSidebar } from '../hooks/useAdminSidebar'
import { isDemoSession } from '../api/demo'

export function AdminLayout() {
  const { user, logout } = useAuth()
  const location = useLocation()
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
        <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
          <div className="relative flex min-h-screen">
            <AdminSidebar {...sidebarProps} />
            <div className="flex min-w-0 flex-1 flex-col">
              <AdminTopBar user={user} onLogout={logout} onOpenSidebar={() => setMobileSidebarOpen(true)} />
              {isDemoSession() ? <div className="border-b border-amber-200 bg-amber-50 px-4 py-2 text-center text-xs font-medium text-amber-900">Demo workspace · changes are simulated and never saved</div> : null}
              <main className="flex-1 overflow-y-auto px-3.5 py-4 sm:px-5 sm:py-5">
                <Suspense fallback={<AdminPageSkeleton />}>
                  <div className="siora-page-enter" key={location.pathname}>
                    <Outlet />
                  </div>
                </Suspense>
              </main>
            </div>
          </div>
        </div>
      </NotificationProvider>
    </AdminCatalogProvider>
  )
}
