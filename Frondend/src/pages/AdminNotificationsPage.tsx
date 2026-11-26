import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  AlertTriangle,
  Bell,
  CheckCheck,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  PackageX,
  ShoppingCart,
} from 'lucide-react'

import { NotificationService } from '../api/services/NotificationService'
import { notificationTarget } from '../components/admin/NotificationBell'
import { StateView } from '../components/common/StateView'
import { useApiQuery } from '../hooks/useApiQuery'
import { useNotifications } from '../context/NotificationContext'
import { useToast } from '../context/ToastContext'
import { formatDate, formatRelativeTime } from '../utils/format'
import { AdminPageHeader } from '../components/admin/AdminPageHeader'
import { AdminStatCard } from '../components/admin/AdminStatCard'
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

const SEVERITY_BADGES: Record<string, string> = {
  info: 'bg-sky-50 text-sky-700 dark:bg-sky-950/40 dark:text-sky-300',
  warning: 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300',
  critical: 'bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-300',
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

  const refetchRef = useRef(query.refetch)
  useEffect(() => {
    refetchRef.current = query.refetch
  })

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
    <div className="mx-auto flex max-w-container-max flex-col gap-4 pb-8">
      {/* ── Page Header (Clean, no hint text) ─────────────────────────────── */}
      <AdminPageHeader eyebrow="Activity & Alerts" title="Notifications">
        <button
          type="button"
          onClick={() => void handleMarkAll()}
          disabled={unreadCount === 0}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200/90 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-xs transition hover:border-champagne-gold hover:text-champagne-gold disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-champagne-gold"
        >
          <CheckCheck size={14} />
          <span>Mark all read</span>
        </button>
      </AdminPageHeader>

      {/* ── Prominent KPI Cards ───────────────────────────────────────────── */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <AdminStatCard
          label="Total Notifications"
          value={total}
          variant="purple"
          icon={<Bell />}
        />
        <AdminStatCard
          label="Unread Alerts"
          value={unreadCount}
          variant="peach"
          icon={<AlertTriangle />}
        />
        <AdminStatCard
          label="Filtered Count"
          value={items.length}
          variant="blue"
          icon={<CheckCircle2 />}
        />
      </div>

      {/* ── Filter Controls ───────────────────────────────────────────────── */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-white p-3 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center gap-2">
          {/* Type filters */}
          <div className="inline-flex flex-wrap items-center gap-0.5 rounded-lg border border-slate-200/80 bg-slate-50 p-0.5 dark:border-slate-800 dark:bg-slate-800/60">
            {TYPE_FILTERS.map((filter) => {
              const isActive = type === filter.value
              return (
                <button
                  key={filter.label}
                  type="button"
                  onClick={() => {
                    setType(filter.value)
                    setPage(0)
                  }}
                  className={`min-h-[36px] rounded-md px-2.5 py-1 text-xs font-medium transition-colors duration-150 ${
                    isActive
                      ? 'bg-white text-slate-950 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                      : 'text-slate-600 hover:text-slate-950 dark:text-slate-400 dark:hover:text-slate-200'
                  }`}
                >
                  {filter.label}
                </button>
              )
            })}
          </div>

          {/* Read status filters */}
          <div className="inline-flex flex-wrap items-center gap-0.5 rounded-lg border border-slate-200/80 bg-slate-50 p-0.5 dark:border-slate-800 dark:bg-slate-800/60">
            {READ_FILTERS.map((filter) => {
              const isActive = isRead === filter.value
              return (
                <button
                  key={filter.label}
                  type="button"
                  onClick={() => {
                    setIsRead(filter.value)
                    setPage(0)
                  }}
                  className={`min-h-[36px] rounded-md px-2.5 py-1 text-xs font-medium transition-colors duration-150 ${
                    isActive
                      ? 'bg-white text-slate-950 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                      : 'text-slate-600 hover:text-slate-950 dark:text-slate-400 dark:hover:text-slate-200'
                  }`}
                >
                  {filter.label}
                </button>
              )
            })}
          </div>
        </div>

        <span className="text-xs text-slate-500 tabular-nums dark:text-slate-400">
          Page {page + 1} of {totalPages}
        </span>
      </div>

      {/* ── Notifications Feed ────────────────────────────────────────────── */}
      <div className="overflow-hidden rounded-xl border border-slate-200/80 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
        {query.isLoading ? (
          <div className="py-12">
            <StateView title="Loading notifications" description="Fetching latest alerts." />
          </div>
        ) : query.isError ? (
          <div className="py-12">
            <StateView
              title="Could not load notifications"
              description="The notification service did not respond."
              actionLabel="Retry"
              onAction={() => void query.refetch()}
              icon="error"
            />
          </div>
        ) : items.length === 0 ? (
          <div className="py-12">
            <StateView
              title="Nothing to show"
              description="No notifications match the active filter criteria."
              icon="notifications_none"
            />
          </div>
        ) : (
          <ul className="divide-y divide-slate-100 dark:divide-slate-800/60">
            {items.map((notification) => {
              const Icon = ICONS[notification.type] ?? Bell
              return (
                <li key={notification.id}>
                  <button
                    type="button"
                    onClick={() => handleSelect(notification)}
                    className={`flex w-full items-start gap-3 p-3.5 text-left transition hover:bg-slate-50/70 dark:hover:bg-slate-800/40 ${
                      notification.isRead ? '' : 'bg-slate-50/50 dark:bg-slate-800/20'
                    }`}
                  >
                    <span
                      className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                        SEVERITY_BADGES[notification.severity] ?? SEVERITY_BADGES.info
                      }`}
                    >
                      <Icon size={16} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                          {notification.title}
                        </span>
                        {!notification.isRead && (
                          <span className="inline-flex items-center rounded-md bg-red-50 px-1.5 py-0.5 text-[11px] font-medium text-red-700 dark:bg-red-500/20 dark:text-red-300">
                            New
                          </span>
                        )}
                      </span>
                      <span className="mt-0.5 block text-xs text-slate-600 dark:text-slate-400">
                        {notification.message}
                      </span>
                      <span className="mt-1.5 block text-xs text-slate-400 dark:text-slate-500">
                        {formatRelativeTime(notification.createdAt)} · {formatDate(notification.createdAt)}
                      </span>
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        )}

        {/* Pagination bar */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-slate-100 p-3 dark:border-slate-800/60">
            <button
              type="button"
              disabled={page === 0}
              onClick={() => setPage((current) => Math.max(0, current - 1))}
              className="inline-flex min-h-[40px] items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
            >
              <ChevronLeft size={14} />
              <span>Previous</span>
            </button>
            <span className="text-xs text-slate-500 tabular-nums dark:text-slate-400">
              Page {page + 1} of {totalPages}
            </span>
            <button
              type="button"
              disabled={page + 1 >= totalPages}
              onClick={() => setPage((current) => current + 1)}
              className="inline-flex min-h-[40px] items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
            >
              <span>Next</span>
              <ChevronRight size={14} />
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
