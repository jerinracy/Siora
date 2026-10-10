import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  AlertTriangle,
  Bell,
  CheckCheck,
  PackageX,
  RefreshCw,
  ShoppingCart,
  WifiOff,
} from 'lucide-react'

import { useNotifications, type NotificationConnectionState } from '../../context/NotificationContext'
import { useToast } from '../../context/ToastContext'
import { formatRelativeTime } from '../../utils/format'
import type { Notification } from '../../types/models'

interface NotificationBellProps {
  onNavigate?: () => void
}

const SEVERITY_STYLES: Record<Notification['severity'], string> = {
  info: 'bg-sky-100 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300',
  warning: 'bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300',
  critical: 'bg-red-100 text-red-700 dark:bg-red-500/15 dark:text-red-300',
}

const ICONS = {
  new_order: ShoppingCart,
  low_stock: AlertTriangle,
  out_of_stock: PackageX,
} as const

const CONNECTION_LABELS: Record<NotificationConnectionState, string> = {
  connecting: 'Connecting to live updates',
  live: 'Live updates on',
  reconnecting: 'Reconnecting to live updates',
  offline: 'Live updates unavailable',
}

/**
 * Resolve the destination for a notification from existing admin routes. Order
 * alerts deep-link to the order invoice, stock alerts to the inventory page.
 */
export function notificationTarget(notification: Notification): string | null {
  if (!notification.relatedId) return null
  if (notification.relatedType === 'order') return `/admin/orders?order=${notification.relatedId}`
  if (notification.relatedType === 'product') return `/admin/inventory?product=${notification.relatedId}`
  return null
}

export function NotificationBell({ onNavigate }: NotificationBellProps) {
  const { notifications, unreadCount, isLoading, error, connectionState, markAsRead, markAllAsRead, refresh } =
    useNotifications()
  const { notify } = useToast()
  const [open, setOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)
  const navigate = useNavigate()

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false)
      }
    }

    if (open) {
      document.addEventListener('mousedown', handleClickOutside)
      return () => document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [open])

  useEffect(() => {
    if (!open) return
    function handleEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('keydown', handleEscape)
    return () => document.removeEventListener('keydown', handleEscape)
  }, [open])

  const handleSelect = (notification: Notification) => {
    const target = notificationTarget(notification)
    setOpen(false)
    onNavigate?.()

    if (!notification.isRead) {
      void markAsRead(notification.id)
    }

    if (!target) {
      notify('This alert has no related record.', 'info')
      return
    }

    navigate(target)
  }

  const handleMarkAll = async () => {
    await markAllAsRead()
    notify('All notifications marked as read.')
  }

  const connectionLabel = CONNECTION_LABELS[connectionState]
  const showOfflineNotice = connectionState === 'offline' || connectionState === 'reconnecting'

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        aria-label={`Notifications${unreadCount > 0 ? `, ${unreadCount} unread` : ''}`}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen((state) => !state)}
        className="relative inline-flex h-11 w-11 items-center justify-center rounded-2xl border border-slate-300 bg-white text-slate-700 transition hover:border-slate-300 hover:text-slate-950 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-slate-700"
      >
        <Bell size={18} />
        {unreadCount > 0 && (
          <span className="absolute -right-0.5 -top-0.5 inline-flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-semibold text-white">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Notifications"
          className="absolute right-0 z-30 mt-2 w-80 overflow-hidden rounded-2xl border border-slate-300 bg-white shadow-lg dark:border-slate-800 dark:bg-slate-900 sm:w-96"
        >
          <div className="flex items-center justify-between gap-3 border-b border-slate-300 px-4 py-3 dark:border-slate-800">
            <div>
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">Notifications</p>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                {unreadCount > 0 ? `${unreadCount} unread` : 'All caught up'}
              </p>
            </div>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={() => void handleMarkAll()}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 transition hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
              >
                <CheckCheck size={14} />
                Mark all read
              </button>
            )}
          </div>

          <p
            className={`flex items-center gap-1.5 border-b border-slate-100 px-4 py-1.5 text-[11px] dark:border-slate-800 ${
              showOfflineNotice
                ? 'text-amber-600 dark:text-amber-400'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            {showOfflineNotice ? <WifiOff size={12} /> : <RefreshCw size={12} />}
            <span className="truncate">{connectionLabel}</span>
          </p>

          <div className="max-h-80 overflow-y-auto">
            {isLoading ? (
              <p className="px-4 py-8 text-center text-sm text-slate-600 dark:text-slate-400">Loading notifications</p>
            ) : error ? (
              <div className="px-4 py-8 text-center">
                <p className="text-sm text-slate-600 dark:text-slate-400">{error}</p>
                <button
                  type="button"
                  onClick={() => void refresh()}
                  className="mt-3 text-xs font-medium text-slate-700 transition hover:text-slate-950 dark:text-slate-300"
                >
                  Try again
                </button>
              </div>
            ) : notifications.length === 0 ? (
              <p className="px-4 py-8 text-center text-sm text-slate-600 dark:text-slate-400">
                You are all caught up.
              </p>
            ) : (
              notifications.map((notification) => {
                const Icon = ICONS[notification.type] ?? Bell
                return (
                  <button
                    key={notification.id}
                    type="button"
                    onClick={() => handleSelect(notification)}
                    className={`flex w-full gap-3 border-b border-slate-100 px-4 py-3 text-left transition last:border-0 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800 ${
                      notification.isRead
                        ? 'bg-white dark:bg-slate-900'
                        : 'bg-slate-50 dark:bg-slate-950'
                    }`}
                  >
                    <span
                      className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl ${
                        SEVERITY_STYLES[notification.severity] ?? SEVERITY_STYLES.info
                      }`}
                    >
                      <Icon size={16} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2">
                        <span className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {notification.title}
                        </span>
                        {!notification.isRead && (
                          <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-red-500" aria-label="Unread" />
                        )}
                      </span>
                      <span className="mt-1 block text-sm text-slate-600 dark:text-slate-400">
                        {notification.message}
                      </span>
                      <span className="mt-2 block text-xs text-slate-500 dark:text-slate-500">
                        {formatRelativeTime(notification.createdAt)}
                      </span>
                    </span>
                  </button>
                )
              })
            )}
          </div>

          <div className="border-t border-slate-300 dark:border-slate-800">
            <button
              type="button"
              onClick={() => {
                setOpen(false)
                onNavigate?.()
                navigate('/admin/notifications')
              }}
              className="w-full px-4 py-3 text-center text-xs font-semibold uppercase tracking-[0.2em] text-slate-600 transition hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
            >
              View all notifications
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
