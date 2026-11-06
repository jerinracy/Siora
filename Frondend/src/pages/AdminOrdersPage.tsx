import { useMemo, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { formatCurrency, formatDate } from '../utils/format'
import { Badge } from '../components/ui/Badge'
import {
  OrderDetailsModal,
  type CustomerOrderStats,
} from '../components/admin/OrderDetailsModal'
import { LoadingState, StateView } from '../components/common/StateView'
import {
  AlertTriangle,
  CheckCircle2,
  ChevronRight,
  Clock,
  Search,
  ShoppingCart,
  Wallet,
  X,
} from 'lucide-react'
import { useApiQuery } from '../hooks/useApiQuery'
import { OrderService } from '../api/services/OrderService'
import { useToast } from '../context/ToastContext'
import { useSearchParams } from 'react-router-dom'
import { AdminPageHeader } from '../components/admin/AdminPageHeader'
import { AdminStatCard } from '../components/admin/AdminStatCard'
import type { Order } from '../types/models'

const orderStatusMap: Record<string, 'success' | 'warning' | 'danger' | 'info'> = {
  Pending: 'warning',
  Confirmed: 'info',
  Processing: 'warning',
  Packaging: 'info',
  Shipped: 'info',
  'In Transit': 'info',
  'Out for Delivery': 'warning',
  Delivered: 'success',
  Canceled: 'danger',
  Refunded: 'danger',
}

const paymentStatusMap: Record<string, 'success' | 'warning' | 'danger' | 'info'> = {
  paid: 'success',
  pending: 'warning',
  refunded: 'danger',
  failed: 'danger',
}

const paymentStatusLabels: Record<string, string> = {
  pending: 'Pending',
  paid: 'Paid',
  refunded: 'Refunded',
  failed: 'Failed',
}

const STATUS_FILTERS = [
  'All',
  'Pending',
  'Processing',
  'Packaging',
  'Shipped',
  'In Transit',
  'Out for Delivery',
  'Delivered',
  'Canceled',
]

function errorDetail(error: unknown, fallback: string) {
  const detail = (error as { response?: { data?: { detail?: unknown } } })?.response?.data?.detail
  return typeof detail === 'string' ? detail : fallback
}

export function AdminOrdersPage() {
  const queryClient = useQueryClient()
  const { notify } = useToast()
  const ordersQuery = useApiQuery({
    queryKey: ['admin', 'orders'],
    queryFn: () => OrderService.getAll(),
  })
  const [selectedOrderId, setSelectedOrderId] = useState<Order['id'] | null>(null)
  const [search, setSearch] = useState('')
  const [activeStatus, setActiveStatus] = useState('All')
  const [searchParams, setSearchParams] = useSearchParams()
  const requestedOrderId = searchParams.get('order')

  const statusMutation = useMutation({
    mutationFn: ({ orderId, status }: { orderId: Order['id']; status: Order['status'] }) =>
      OrderService.updateStatus(orderId, status),
    onSuccess: (order, variables) => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'orders'] })
      notify(
        variables.status === 'Canceled'
          ? `Order ${order.number} canceled and its stock returned to inventory.`
          : `Order ${order.number} marked as ${variables.status}.`,
      )
    },
    onError: (error) => {
      notify(errorDetail(error, 'Order status could not be updated.'), 'error')
    },
  })

  const paymentMutation = useMutation({
    mutationFn: ({
      orderId,
      paymentStatus,
      paymentMethod,
      paymentTransactionId,
    }: {
      orderId: Order['id']
      paymentStatus: string
      paymentMethod: string
      paymentTransactionId: string
    }) => OrderService.updatePayment(orderId, { paymentStatus, paymentMethod, paymentTransactionId }),
    onSuccess: (order) => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'orders'] })
      notify(
        order.payment.transactionId
          ? `Payment recorded for ${order.number} (${order.payment.methodLabel} · ${order.payment.transactionId}).`
          : `Payment for ${order.number} reset to pending.`,
      )
    },
    onError: (error) => {
      notify(errorDetail(error, 'Payment could not be saved.'), 'error')
    },
  })

  const ordersList = useMemo(() => ordersQuery.data ?? [], [ordersQuery.data])

  const requestedOrder = requestedOrderId
    ? ordersList.find((order) => String(order.id) === requestedOrderId)
    : undefined
  const missingRequestedOrder = Boolean(requestedOrderId) && !ordersQuery.isLoading && !requestedOrder

  const activeOrder =
    requestedOrder ?? ordersList.find((order) => order.id === selectedOrderId) ?? null

  const closeOrder = () => {
    setSelectedOrderId(null)
    if (requestedOrderId) setSearchParams({}, { replace: true })
  }
  const isSaving = statusMutation.isPending || paymentMutation.isPending

  const customerStats = useMemo<CustomerOrderStats | undefined>(() => {
    if (!activeOrder) return undefined

    const phone = activeOrder.shippingAddress.phone?.trim()
    const name = activeOrder.customer.name?.trim()
    const matches = ordersList.filter((order) => {
      const samePhone = phone && order.shippingAddress.phone?.trim() === phone
      const sameName = !phone && order.customer.name?.trim() === name
      return samePhone || sameName
    })

    return {
      orderCount: matches.length,
      lifetimeTotal: matches.reduce((sum, order) => sum + order.total, 0),
    }
  }, [activeOrder, ordersList])

  // Filtered orders with search and status
  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase()
    return ordersList.filter((order) => {
      const matchesSearch =
        !q ||
        order.number.toLowerCase().includes(q) ||
        order.customer.name.toLowerCase().includes(q) ||
        (order.shippingAddress.phone && order.shippingAddress.phone.includes(q))
      const matchesStatus =
        activeStatus === 'All' || order.status.toLowerCase() === activeStatus.toLowerCase()
      return matchesSearch && matchesStatus
    })
  }, [ordersList, search, activeStatus])

  // Summary KPI values
  const totalRevenue = useMemo(
    () => ordersList.reduce((acc, order) => acc + (order.total || 0), 0),
    [ordersList]
  )
  const pendingCount = useMemo(
    () => ordersList.filter((o) => o.status === 'Pending' || o.status === 'Processing').length,
    [ordersList]
  )
  const deliveredCount = useMemo(
    () => ordersList.filter((o) => o.status === 'Delivered').length,
    [ordersList]
  )

  if (ordersQuery.isLoading) {
    return <LoadingState />
  }

  if (ordersQuery.isError) {
    return (
      <StateView
        title="Could not load orders"
        description="Unable to load orders from the API."
        actionLabel="Retry"
        onAction={() => void ordersQuery.refetch()}
        icon="error"
      />
    )
  }

  return (
    <div className="mx-auto flex max-w-container-max flex-col gap-4 pb-8">
      {missingRequestedOrder && (
        <div
          role="status"
          className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs font-medium text-amber-800 dark:border-amber-800/50 dark:bg-amber-950/30 dark:text-amber-300"
        >
          That order is no longer available.
        </div>
      )}

      {/* ── Page Header (Clean, no hint text) ─────────────────────────────── */}
      <AdminPageHeader eyebrow="Sales & Fulfillment" title="Orders" />

      {/* ── Prominent KPI Cards ───────────────────────────────────────────── */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <AdminStatCard
          label="Total Orders"
          value={ordersList.length}
          variant="purple"
          icon={<ShoppingCart />}
        />
        <AdminStatCard
          label="Total Sales Revenue"
          value={formatCurrency(totalRevenue)}
          variant="gold"
          icon={<Wallet />}
        />
        <AdminStatCard
          label="Pending / Processing"
          value={pendingCount}
          variant="peach"
          icon={<Clock />}
        />
        <AdminStatCard
          label="Delivered Orders"
          value={deliveredCount}
          variant="green"
          icon={<CheckCircle2 />}
        />
      </div>

      {/* ── Search & Filter Controls ──────────────────────────────────────── */}
      <div className="flex flex-col gap-2.5 rounded-xl border border-slate-200/80 bg-white p-3 shadow-xs dark:border-slate-800 dark:bg-slate-900 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 sm:max-w-md">
          <Search
            size={15}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
          />
          <input
            type="text"
            placeholder="Search orders by number, customer name, phone..."
            className="w-full rounded-lg border border-slate-200 bg-slate-50/80 py-1.5 pl-8 pr-8 text-xs text-slate-900 outline-none transition focus:border-champagne-gold focus:bg-white dark:border-slate-800 dark:bg-slate-800/80 dark:text-slate-100 dark:focus:border-champagne-gold dark:focus:bg-slate-800"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          {search ? (
            <button
              type="button"
              onClick={() => setSearch('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
            >
              <X size={13} />
            </button>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-1">
          {STATUS_FILTERS.map((status) => {
            const isActive = activeStatus === status
            return (
              <button
                key={status}
                type="button"
                onClick={() => setActiveStatus(status)}
                className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-all duration-150 ${
                  isActive
                    ? 'bg-slate-900 text-white shadow-xs dark:bg-slate-100 dark:text-slate-950'
                    : 'text-slate-600 hover:text-slate-950 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                {status}
              </button>
            )
          })}
        </div>
      </div>

      {/* ── Orders Data Table ─────────────────────────────────────────────── */}
      <div className="overflow-hidden rounded-xl border border-slate-200/80 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/60 text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-500">
                <th className="px-4 py-3 font-semibold">Order</th>
                <th className="px-4 py-3 font-semibold">Customer</th>
                <th className="px-4 py-3 font-semibold">Items</th>
                <th className="px-4 py-3 font-semibold">Date</th>
                <th className="px-4 py-3 font-semibold">Payment</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 text-right font-semibold">Total</th>
                <th className="px-4 py-3 text-right font-semibold">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
              {filteredOrders.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center">
                    <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      No orders found matching criteria
                    </p>
                  </td>
                </tr>
              ) : (
                filteredOrders.map((order) => {
                  const initials =
                    order.customer?.name
                      ?.split(' ')
                      .map((n) => n[0])
                      .join('')
                      .toUpperCase()
                      .slice(0, 2) || 'CU'

                  return (
                    <tr
                      key={order.id}
                      onClick={() => setSelectedOrderId(order.id)}
                      className="group cursor-pointer transition-colors hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                    >
                      <td className="px-4 py-2.5 font-semibold text-slate-900 transition-colors group-hover:text-champagne-gold dark:text-slate-100">
                        {order.number}
                      </td>
                      <td className="px-4 py-2.5">
                        <div className="flex items-center gap-2">
                          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-slate-100 text-[9px] font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                            {initials}
                          </span>
                          <span className="truncate max-w-[120px] font-medium text-slate-800 dark:text-slate-200" title={order.customer.name}>
                            {order.customer.name}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-2.5 text-slate-600 dark:text-slate-400">
                        {order.items.length === 0 ? (
                          <span>&mdash;</span>
                        ) : (
                          <span className="truncate max-w-[150px] inline-block">
                            {order.items[0]?.productName}
                            {order.items.length > 1 ? ` +${order.items.length - 1}` : ''}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-2.5 whitespace-nowrap text-slate-500 dark:text-slate-400">
                        {formatDate(order.createdAt)}
                      </td>
                      <td className="px-4 py-2.5">
                        <div className="flex flex-col">
                          <Badge
                            variant={paymentStatusMap[order.payment.status] ?? 'warning'}
                            className="px-2 py-0.5 text-[9px] tracking-wider w-fit"
                          >
                            {paymentStatusLabels[order.payment.status] ?? 'Pending'}
                          </Badge>
                          {order.payment.methodLabel ? (
                            <span className="mt-0.5 text-[10px] text-slate-500 dark:text-slate-400">
                              {order.payment.methodLabel}
                            </span>
                          ) : null}
                        </div>
                      </td>
                      <td className="px-4 py-2.5">
                        <Badge
                          variant={orderStatusMap[order.status] || 'info'}
                          className="px-2 py-0.5 text-[9px] tracking-wider"
                        >
                          {order.status}
                        </Badge>
                      </td>
                      <td className="px-4 py-2.5 text-right font-bold text-slate-900 dark:text-slate-100">
                        {formatCurrency(order.total)}
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <span className="inline-flex items-center gap-0.5 text-xs font-semibold text-slate-500 group-hover:text-champagne-gold transition-colors">
                          <span>Details</span>
                          <ChevronRight size={13} />
                        </span>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      <OrderDetailsModal
        busy={isSaving}
        customerStats={customerStats}
        key={activeOrder ? String(activeOrder.id) : 'order-details'}
        onChangeStatus={(order, status) => statusMutation.mutate({ orderId: order.id, status })}
        onClose={closeOrder}
        onSavePayment={(order, payment) =>
          paymentMutation.mutate({ orderId: order.id, ...payment })
        }
        order={activeOrder}
      />
    </div>
  )
}
