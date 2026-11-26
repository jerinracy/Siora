import { useEffect, useRef, useState } from 'react'
import { Moon, Sun, Settings, LogOut, Menu } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { User } from '../../types/models'
import { useAdminTheme } from '../../hooks/useAdminTheme'
import { NotificationBell } from './NotificationBell'

interface AdminTopBarProps {
  user?: User | null
  onLogout: () => void
  onOpenSidebar?: () => void
}

export function AdminTopBar({ user, onLogout, onOpenSidebar }: AdminTopBarProps) {
  const { isDark, toggleTheme } = useAdminTheme()
  const [userMenuOpen, setUserMenuOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)
  const navigate = useNavigate()

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      const target = event.target as Node

      if (menuRef.current && !menuRef.current.contains(target)) {
        setUserMenuOpen(false)
      }
    }

    if (userMenuOpen) {
      document.addEventListener('mousedown', handleClickOutside)
      return () => document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [userMenuOpen])

  const handleSettings = () => {
    navigate('/admin/settings')
    setUserMenuOpen(false)
  }

  const handleLogout = () => {
    setUserMenuOpen(false)
    onLogout()
  }

  return (
    <header className="sticky top-0 z-20 border-b border-slate-300 bg-white/95 backdrop-blur-xl dark:border-slate-800 dark:bg-slate-950/95">
      <div className="mx-auto flex max-w-container-max items-center justify-between md:justify-end gap-4 px-4 py-4 md:px-6 lg:px-8">
        <div className="flex items-center gap-3 md:hidden">
          <button
            type="button"
            aria-label="Open sidebar menu"
            onClick={onOpenSidebar}
            className="inline-flex h-11 w-11 items-center justify-center rounded-2xl border border-slate-300 bg-white text-slate-700 transition hover:border-slate-300 hover:text-slate-950 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-slate-700"
          >
            <Menu size={20} />
          </button>
          <span className="text-sm font-semibold tracking-wider text-slate-900 dark:text-slate-100 uppercase">SIORA Admin</span>
        </div>
        <div className="flex items-center gap-3">
          <NotificationBell />

          <button
            type="button"
            aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            onClick={toggleTheme}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition-colors hover:border-slate-300 hover:text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
          >
            {isDark ? <Sun size={16} /> : <Moon size={16} />}
          </button>

          <div className="relative" ref={menuRef}>
            <button
              type="button"
              onClick={() => setUserMenuOpen((state) => !state)}
              className="flex items-center gap-2.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 transition-colors hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700"
            >
              <div className="flex h-8 w-8 items-center justify-center rounded-md bg-stone-100 text-stone-700 font-medium text-xs dark:bg-slate-800 dark:text-slate-300">
                {user?.name?.[0] ?? 'A'}
              </div>
              <div className="hidden min-w-0 flex-col text-left truncate md:flex">
                <span className="truncate text-xs font-semibold text-slate-900 dark:text-slate-100">{user?.name ?? 'Admin'}</span>
                <span className="truncate text-[11px] font-medium text-slate-500 dark:text-slate-400">{user?.role === 'superadmin' || user?.role === 'super_admin' ? 'Super admin' : 'Admin'}</span>
              </div>
            </button>

            {userMenuOpen && (
              <div className="absolute right-0 mt-1.5 w-48 rounded-lg border border-slate-200 bg-white shadow-md py-1 dark:border-slate-800 dark:bg-slate-900">
                <button
                  type="button"
                  onClick={handleSettings}
                  className="flex w-full items-center gap-2.5 px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  <Settings size={15} />
                  Settings
                </button>
                <div className="border-t border-slate-200 dark:border-slate-800 my-1" />
                <button
                  type="button"
                  onClick={handleLogout}
                  className="flex w-full items-center gap-2.5 px-3 py-2 text-xs font-medium text-red-600 transition-colors hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/20"
                >
                  <LogOut size={15} />
                  Logout
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  )
}
