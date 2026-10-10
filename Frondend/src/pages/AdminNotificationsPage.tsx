import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AlertTriangle, Bell, CheckCheck, PackageX, ShoppingCart } from 'lucide-react'

import { NotificationService } from '../api/services/NotificationService'
import { notificationTarget } from '../components/admin/NotificationBell'
import { StateView } from '../components/common/StateView'
import { useApiQuery } from '../hooks/useApiQuery'
import { useNotifications } from '../context/NotificationContext'
import { useToast } from '../context/ToastContext'
import { formatDate, formatRelativeTime } from '../utils/format'
import type { Notification, NotificationType } from '../types/models'

const PAGE_SIZE = 20

const TYPE_FILTERS: Array<{ label: string; value?: NotificationType }> = [
  { label: 'All' },
  { label: 'Orders', value: 'new_order' },
  { label: 'Low stock', value: 'low_stock' },
  { label: 'Out of stock', value: 'out_of_stock' },
]

const READ_FILTERS: Array<{ label: string; value?: boolean }> = [
  { label: 'All' },
  { label: 'Unread', value: false },
  { label: 'Read', value: true },
]

const ICONS = {
  new_order: ShoppingCart,
  low_stock: AlertTriangle,
  out_of_stock: PackageX,
} as const

const SEVERITY_LABELS: Record<string, string> = {
  info: 'Info',
  warning: 'Warning',
  critical: 'Critical',
}

const SEVERITY_BADGES: Record<string, string> = {
  info: 'bg-sky-100 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300',
  warning: 'bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300',
  critical: 'bg-red-100 text-red-700 dark:bg-red-500/15 dark:text-red-300',
}

export function AdminNotificationsPage() {
  const { notify } = useToast()
  const { unreadCount, markAsRead, markAllAsRead, refresh } = useNotifications()
  const [type, setType] = useState<NotificationType | undefined>(undefined)
  const [isRead, setIsRead] = useState<boolean | undefined>(undefined)
  const [page, setPage] = useState(0)
  const navigate = useNavigate()

  const query = useApiQuery({
    queryKey: ['admin', 'notifications', type ?? 'all', isRead ?? 'all', page],
    queryFn: () =>
      NotificationService.getAll({
        type,
        isRead,
        skip: page * PAGE_SIZE,
        limit: PAGE_SIZE,
      }),
  })

  // The query object is a fresh reference on every render, so it is kept in a
  // ref instead of an effect dependency - otherwise this resync would loop.
  const refetchRef = useRef(query.refetch)
  useEffect(() => {
    refetchRef.current = query.refetch
  })

  // A new notification can arrive over the WebSocket while this page is open;
  // pull the persisted history forward so it matches the bell.
  useEffect(() => {
    if (unreadCount === 0) return
    const timer = setTimeout(() => {
      void refresh()
      void refetchRef.current()
    }, 1500)
    return () => clearTimeout(timer)
  }, [refresh, unreadCount])

  const items = useMemo(() => query.data?.items ?? [], [query.data])
  const total = query.data?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))

  const handleSelect = (notification: Notification) => {
    const target = notificationTarget(notification)

    if (!notification.isRead) {
      void markAsRead(notification.id)
      void query.refetch()
    }

    if (!target) {
      notify('This alert has no related record.', 'info')
      return
    }

    navigate(target)
  }

  const handleMarkAll = async () => {
    await markAllAsRead()
    await query.refetch()
    notify('All notifications marked as read.')
  }

  return (
    <main className="mx-auto max-w-container-max space-y-6">
      <section className="rounded-[32px] border border-slate-300 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-950">
        <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
          <div>
            <p className="text-sm uppercase tracking-[0.35em] text-slate-600 dark:text-slate-400">
              Notifications
            </p>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-950 dark:text-slate-100">
              Notification center
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-slate-600 dark:text-slate-400">
              Every order and inventory alert recorded for this store, newest first. Reading an alert
              here only clears it for you.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void handleMarkAll()}
            disabled={unreadCount === 0}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-3xl border border-slate-300 bg-white px-5 text-sm font-semibold text-slate-700 transition hover:border-slate-400 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-slate-700"
          >
            <CheckCheck size={16} />
            Mark all read
          </button>
        </div>
      </section>

      <section className="rounded-[32px] border border-slate-300 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-950">
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <div className="flex flex-wrap gap-2">
            {TYPE_FILTERS.map((filter) => (
              <button
                key={filter.label}
                type="button"
                onClick={() => {
                  setType(filter.value)
                  setPage(0)
                }}
                className={`rounded-full border px-4 py-1.5 text-sm font-medium transition ${
                  type === filter.value
                    ? 'border-slate-950 bg-slate-950 text-white dark:border-slate-100 dark:bg-slate-100 dark:text-slate-950'
                    : 'border-slate-300 bg-slate-50 text-slate-700 hover:border-slate-400 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-slate-700'
                }`}
              >
                {filter.label}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            {READ_FILTERS.map((filter) => (
              <button
                key={filter.label}
                type="button"
                onClick={() => {
                  setIsRead(filter.value)
                  setPage(0)
                }}
                className={`rounded-full border px-4 py-1.5 text-sm font-medium transition ${
                  isRead === filter.value
                    ? 'border-slate-950 bg-slate-950 text-white dark:border-slate-100 dark:bg-slate-100 dark:text-slate-950'
                    : 'border-slate-300 bg-slate-50 text-slate-700 hover:border-slate-400 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-slate-700'
                }`}
              >
                {filter.label}
              </button>
            ))}
          </div>
          <span className="ml-auto text-sm text-slate-600 dark:text-slate-400">
            {total} notification{total === 1 ? '' : 's'} · {unreadCount} unread
          </span>
        </div>

        {query.isLoading ? (
          <StateView title="Loading notifications" description="Fetching the latest alerts." />
        ) : query.isError ? (
          <StateView
            title="Could not load notifications"
            description="The notification service did not respond."
            actionLabel="Retry"
            onAction={() => void query.refetch()}
            icon="error"
          />
        ) : items.length === 0 ? (
          <StateView
            title="Nothing to show"
            description="No notification matches these filters yet."
            icon="notifications_none"
          />
        ) : (
          <ul className="divide-y divide-slate-300 dark:divide-slate-800">
            {items.map((notification) => {
              const Icon = ICONS[notification.type] ?? Bell
              return (
                <li key={notification.id}>
                  <button
                    type="button"
                    onClick={() => handleSelect(notification)}
                    className={`flex w-full items-start gap-4 px-2 py-4 text-left transition hover:bg-slate-50 dark:hover:bg-slate-900 ${
                      notification.isRead ? '' : 'bg-slate-50/60 dark:bg-slate-950/60'
                    }`}
                  >
                    <span
                      className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl ${
                        SEVERITY_BADGES[notification.severity] ?? SEVERITY_BADGES.info
                      }`}
                    >
                      <Icon size={18} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {notification.title}
                        </span>
                        <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-slate-500 dark:text-slate-400">
                          {SEVERITY_LABELS[notification.severity] ?? notification.severity}
                        </span>
                        {!notification.isRead && (
                          <span className="inline-flex items-center rounded-full bg-red-100 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-[0.2em] text-red-700 dark:bg-red-500/15 dark:text-red-300">
                            New
                          </span>
                        )}
                      </span>
                      <span className="mt-1 block text-sm text-slate-600 dark:text-slate-400">
                        {notification.message}
                      </span>
                      <span className="mt-2 block text-xs text-slate-500 dark:text-slate-500">
                        {formatRelativeTime(notification.createdAt)} · {formatDate(notification.createdAt)}
                        {notification.isRead && notification.readAt
                          ? ` · read ${formatRelativeTime(notification.readAt)}`
                          : ''}
                      </span>
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        )}

        <div className="mt-6 flex items-center justify-between gap-4">
          <button
            type="button"
            disabled={page === 0}
            onClick={() => setPage((current) => Math.max(0, current - 1))}
            className="rounded-full border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:border-slate-400 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
          >
            Previous
          </button>
          <span className="text-sm text-slate-600 dark:text-slate-400">
            Page {page + 1} of {totalPages}
          </span>
          <button
            type="button"
            disabled={page + 1 >= totalPages}
            onClick={() => setPage((current) => current + 1)}
            className="rounded-full border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:border-slate-400 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
          >
            Next
          </button>
        </div>
      </section>
    </main>
  )
}
