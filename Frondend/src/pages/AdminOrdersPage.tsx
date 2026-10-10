import { useMemo, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { formatCurrency, formatDate } from '../utils/format'
import { Badge } from '../components/ui/Badge'
import {
  OrderDetailsModal,
  type CustomerOrderStats,
} from '../components/admin/OrderDetailsModal'
import { LoadingState, StateView } from '../components/common/StateView'
import { ChevronRight } from 'lucide-react'
import { useApiQuery } from '../hooks/useApiQuery'
import { OrderService } from '../api/services/OrderService'
import { useToast } from '../context/ToastContext'
import { useSearchParams } from 'react-router-dom'
import type { Order } from '../types/models'

const orderStatusMap: Record<string, 'success' | 'warning' | 'danger' | 'info'> = {
  Delivered: 'success',
  Processing: 'warning',
  Shipped: 'info',
  Pending: 'warning',
  Confirmed: 'info',
  Canceled: 'danger',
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

  // Deep link from a notification: /admin/orders?order=<id> opens that invoice.
  // The requested order is derived from the URL rather than copied into state,
  // so it can never disagree with the link that opened it.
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

  // Derived from the already-loaded list so the modal can show how much this
  // customer has ordered before. Phone is the stronger identifier, with the
  // name as a fallback for guest orders.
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
    <main className="mx-auto max-w-container-max space-y-6">
      {missingRequestedOrder && (
        <p
          role="status"
          className="rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:border-amber-800/50 dark:bg-amber-950/30 dark:text-amber-300"
        >
          That order is no longer available.
        </p>
      )}
      <section className="rounded-[32px] border border-slate-300 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-950">
        <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
          <div>
            <p className="text-sm uppercase tracking-[0.35em] text-slate-600 dark:text-slate-400">Orders</p>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-950 dark:text-slate-100">Order fulfillment</h1>
            <p className="mt-2 max-w-2xl text-sm text-slate-600 dark:text-slate-400">
              Select any order to open its invoice, change the fulfillment status, or record a manual payment.
            </p>
          </div>
          <button className="inline-flex h-11 items-center justify-center rounded-3xl bg-slate-950 px-5 text-sm font-semibold text-white transition hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-slate-200">
            Export orders
          </button>
        </div>
      </section>

      <section>
        <div className="rounded-[32px] border border-slate-300 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-950">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap gap-3">
              {['All', 'Pending', 'Confirmed', 'Shipped', 'Delivered'].map((status) => (
                <button
                  key={status}
                  type="button"
                  className="rounded-full border border-slate-300 bg-slate-50 px-4 py-1.5 text-sm font-medium text-slate-700 transition hover:border-slate-300 hover:bg-slate-200 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-slate-700 dark:hover:bg-slate-800"
                >
                  {status}
                </button>
              ))}
            </div>
            <div className="relative w-full max-w-xs">
              <input
                type="search"
                placeholder="Search orders"
                className="w-full rounded-3xl border border-slate-300 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-slate-400 focus:bg-white dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100 dark:focus:bg-slate-900 dark:focus:border-slate-700 dark:focus:text-slate-100"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-300 text-left text-sm text-slate-700 dark:divide-slate-800 dark:text-slate-300">
              <thead className="bg-slate-50 text-slate-600 dark:bg-slate-900 dark:text-slate-400">
                <tr>
                  <th className="px-6 py-3">Order</th>
                  <th className="px-6 py-3">Customer</th>
                  <th className="px-6 py-3">Items</th>
                  <th className="px-6 py-3">Date</th>
                  <th className="px-6 py-3">Payment</th>
                  <th className="px-6 py-3">Status</th>
                  <th className="px-6 py-3 text-right">Total</th>
                  <th className="px-6 py-3" aria-label="Open details" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-300 dark:divide-slate-800">
                {ordersList.map((order) => (
                  <tr
                    key={order.id}
                    className="cursor-pointer transition hover:bg-slate-50 dark:hover:bg-slate-900"
                    onClick={() => setSelectedOrderId(order.id)}
                    tabIndex={0}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault()
                        setSelectedOrderId(order.id)
                      }
                    }}
                  >
                    <td className="px-6 py-3 font-semibold text-slate-900 dark:text-slate-100">{order.number}</td>
                    <td className="px-6 py-3">{order.customer.name}</td>
                    <td className="px-6 py-3">
                      {order.items.length === 0 ? (
                        <span className="text-slate-500 dark:text-slate-400">&mdash;</span>
                      ) : (
                        <ul className="space-y-0.5">
                          {order.items.slice(0, 2).map((item) => (
                            <li key={String(item.id)} className="max-w-[16rem] truncate">
                              <span className="text-slate-900 dark:text-slate-100">{item.productName}</span>
                              <span className="ml-2 text-slate-600 dark:text-slate-400">x{item.quantity}</span>
                            </li>
                          ))}
                          {order.items.length > 2 ? (
                            <li className="text-xs text-slate-600 dark:text-slate-400">
                              +{order.items.length - 2} more item{order.items.length - 2 === 1 ? '' : 's'}
                            </li>
                          ) : null}
                        </ul>
                      )}
                    </td>
                    <td className="px-6 py-3">{formatDate(order.createdAt)}</td>
                    <td className="px-6 py-3">
                      <Badge variant={paymentStatusMap[order.payment.status] ?? 'warning'}>
                        {paymentStatusLabels[order.payment.status] ?? 'Pending'}
                      </Badge>
                      {order.payment.methodLabel ? (
                        <span className="mt-1 block text-xs text-slate-600 dark:text-slate-400">
                          {order.payment.methodLabel}
                        </span>
                      ) : null}
                    </td>
                    <td className="px-6 py-3">
                      <Badge variant={orderStatusMap[order.status] || 'info'}>{order.status}</Badge>
                    </td>
                    <td className="px-6 py-3 text-right font-semibold">{formatCurrency(order.total)}</td>
                    <td className="px-6 py-3 text-right">
                      <span className="inline-flex items-center gap-1 text-sm font-medium text-slate-600 transition group-hover:text-slate-950 dark:text-slate-300 dark:hover:text-white">
                        Details
                        <ChevronRight size={16} />
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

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
    </main>
  )
}