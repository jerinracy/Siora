import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Badge } from '../ui/Badge'
import { ConfirmDialog } from '../ui/ConfirmDialog'
import { MaterialIcon } from '../ui/MaterialIcon'
import { SmartImage } from '../ui/SmartImage'
import { resolveMediaUrl } from '../../api/utils/mediaUrl'
import { useToast } from '../../context/ToastContext'
import { OrderTimeline } from '../common/OrderTimeline'
import { deliveryAreaLabel } from '../../utils/deliveryQuote'
import { formatCurrency, formatDate } from '../../utils/format'
import type { Order } from '../../types/models'

/**
 * Full-screen admin invoice for a single order.
 *
 * Opens from the orders table. The layout answers the questions staff ask
 * first — what was ordered and how many units, what is owed, has it been paid —
 * before the two editable pieces: the fulfillment status and the manual payment
 * record (method + transaction id) for payments taken outside the app.
 */

const STATUS_OPTIONS: Order['status'][] = [
  'Pending',
  'Confirmed',
  'Processing',
  'Packaging',
  'Shipped',
  'In Transit',
  'Out for Delivery',
  'Delivered',
  'Canceled',
]
const PAYMENT_OPTIONS: Array<{ value: Order['payment']['status']; label: string }> = [
  { value: 'pending', label: 'Pending' },
  { value: 'paid', label: 'Paid' },
  { value: 'refunded', label: 'Refunded' },
]

const PAYMENT_METHODS = ['bKash', 'Nagad', 'Rocket', 'Card', 'Cash on delivery', 'Bank transfer']

const STATUS_BADGE: Record<string, 'success' | 'warning' | 'danger' | 'info'> = {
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

const PAYMENT_BADGE: Record<string, 'success' | 'warning' | 'danger' | 'info'> = {
  paid: 'success',
  pending: 'warning',
  refunded: 'danger',
  failed: 'danger',
}

const fieldClassName =
  'w-full rounded-2xl border border-slate-300 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-slate-400 focus:bg-white dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100'

const primaryButtonClass =
  'inline-flex h-11 items-center justify-center rounded-2xl bg-slate-950 px-5 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-slate-200'

const secondaryButtonClass =
  'inline-flex h-11 items-center justify-center rounded-2xl border border-slate-300 px-5 text-sm font-semibold text-slate-700 transition hover:border-slate-400 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-800 dark:text-slate-200 dark:hover:bg-slate-900'

export interface CustomerOrderStats {
  orderCount: number
  lifetimeTotal: number
}

interface OrderDetailsModalProps {
  /** Mount with `key={order.id}` so the form state initialises per order. */
  order: Order | null
  busy?: boolean
  customerStats?: CustomerOrderStats
  onClose: () => void
  onChangeStatus: (order: Order, status: Order['status']) => void
  onSavePayment: (
    order: Order,
    payment: { paymentStatus: string; paymentMethod: string; paymentTransactionId: string },
  ) => void
}

function SummaryTile({ label, value, hint }: { label: string; value: ReactNode; hint?: ReactNode }) {
  return (
    <div className="rounded-2xl border border-slate-300 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-950">
      <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-600 dark:text-slate-400">
        {label}
      </p>
      <p className="mt-1 text-xl font-semibold leading-tight text-slate-950 dark:text-slate-100">{value}</p>
      {hint ? <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">{hint}</p> : null}
    </div>
  )
}

function SectionCard({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  return (
    <section className="rounded-2xl border border-slate-300 bg-white p-5 dark:border-slate-800 dark:bg-slate-950">
      <h3 className="text-sm font-semibold uppercase tracking-[0.18em] text-slate-950 dark:text-slate-100">
        {title}
      </h3>
      {description ? (
        <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">{description}</p>
      ) : null}
      <div className="mt-4">{children}</div>
    </section>
  )
}

export function OrderDetailsModal({
  order,
  busy = false,
  customerStats,
  onClose,
  onChangeStatus,
  onSavePayment,
}: OrderDetailsModalProps) {
  const { notify } = useToast()
  const [statusChoice, setStatusChoice] = useState<Order['status']>(order?.status ?? 'Pending')
  const [paymentStatus, setPaymentStatus] = useState<Order['payment']['status']>(
    order?.payment.status ?? 'pending',
  )
  const [paymentMethod, setPaymentMethod] = useState(order?.payment.methodLabel ?? '')
  const [transactionId, setTransactionId] = useState(order?.payment.transactionId ?? '')
  const [statusConfirm, setStatusConfirm] = useState<Order['status'] | null>(null)

  useEffect(() => {
    if (!order) return

    function handleEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose()
    }

    document.addEventListener('keydown', handleEscape)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', handleEscape)
      document.body.style.overflow = ''
    }
  }, [onClose, order])

  if (!order) return null

  const totalUnits = order.items.reduce((sum, item) => sum + item.quantity, 0)
  const isCancelling = statusConfirm === 'Canceled'
  const needsPaymentDetails = paymentStatus === 'paid' || paymentStatus === 'refunded'
  const paymentLabel = PAYMENT_OPTIONS.find((option) => option.value === order.payment.status)?.label ?? 'Pending'

  const handlePaymentSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    if (needsPaymentDetails && !paymentMethod.trim()) {
      notify('Enter the payment method (for example bKash).', 'error')
      return
    }
    if (needsPaymentDetails && !transactionId.trim()) {
      notify('Enter the transaction ID sent by the customer.', 'error')
      return
    }

    onSavePayment(order, {
      paymentStatus,
      paymentMethod: paymentMethod.trim(),
      paymentTransactionId: transactionId.trim(),
    })
  }

  return createPortal(
    <div className="fixed inset-0 z-50 flex justify-center bg-slate-900/70 p-0 backdrop-blur-sm sm:p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="order-details-title"
        className="flex h-full w-full max-w-6xl flex-col overflow-hidden bg-white shadow-2xl sm:h-[calc(100vh-2rem)] sm:rounded-[32px] sm:border sm:border-slate-300 dark:bg-slate-950 dark:sm:border-slate-800"
      >
        {/* Header */}
        <header className="flex items-start justify-between gap-4 border-b border-slate-300 px-5 py-4 sm:px-8 sm:py-5 dark:border-slate-800">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-[0.3em] text-slate-600 dark:text-slate-400">
              Order details
            </p>
            <div className="mt-1.5 flex flex-wrap items-center gap-3">
              <h2
                id="order-details-title"
                className="text-2xl font-semibold tracking-tight text-slate-950 dark:text-slate-100"
              >
                {order.number}
              </h2>
              <Badge variant={STATUS_BADGE[order.status] ?? 'info'}>{order.status}</Badge>
              <Badge variant={PAYMENT_BADGE[order.payment.status] ?? 'warning'}>
                {paymentLabel}
              </Badge>
            </div>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Placed {formatDate(order.createdAt)} &middot; {order.customer.name} &middot;{' '}
              {order.shippingAddress.phone}
            </p>
          </div>
          <button
            type="button"
            aria-label="Close order details"
            onClick={onClose}
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-slate-600 transition hover:bg-slate-200 hover:text-slate-950 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <MaterialIcon name="close" className="text-[20px]" />
          </button>
        </header>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-5 sm:px-8 sm:py-6">
          <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_23rem] xl:items-start">
            <div className="space-y-5">
              {/* Order Processing Timeline */}
              <OrderTimeline status={order.status} createdAt={order.createdAt} />

              {/* What was ordered — answered at a glance */}
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                <SummaryTile
                  label="Products"
                  value={order.items.length}
                  hint={order.items.length === 1 ? '1 product line' : `${order.items.length} product lines`}
                />
                <SummaryTile
                  label="Total units"
                  value={totalUnits}
                  hint={totalUnits === 1 ? '1 item ordered' : `${totalUnits} items ordered`}
                />
                <SummaryTile
                  label="Delivery charge"
                  value={order.deliveryCharge > 0 ? formatCurrency(order.deliveryCharge) : 'Free'}
                />
                <SummaryTile label="Order total" value={formatCurrency(order.total)} hint="Payable by customer" />
              </div>

              {/* Line items */}
              <section className="overflow-hidden rounded-2xl border border-slate-300 dark:border-slate-800">
                <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b border-slate-300 bg-slate-50 px-4 py-3 dark:border-slate-800 dark:bg-slate-900">
                  <h3 className="text-sm font-semibold uppercase tracking-[0.18em] text-slate-950 dark:text-slate-100">
                    Items ordered
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-400">
                    {order.items.length} line{order.items.length === 1 ? '' : 's'} &middot; {totalUnits} unit
                    {totalUnits === 1 ? '' : 's'}
                  </p>
                </div>

                {order.items.length === 0 ? (
                  <p className="px-4 py-8 text-center text-sm text-slate-600 dark:text-slate-400">
                    No line items recorded for this order.
                  </p>
                ) : (
                  <ul className="divide-y divide-slate-200 dark:divide-slate-800">
                    {order.items.map((item) => (
                      <li
                        key={String(item.id)}
                        className="flex items-center gap-4 px-4 py-4 transition hover:bg-slate-50 dark:hover:bg-slate-900"
                      >
                        <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-slate-100 dark:bg-slate-900">
                          {item.imageUrl ? (
                            <SmartImage
                              alt={item.productName}
                              className="h-full w-full"
                              imgClassName="h-full w-full object-cover"
                              src={resolveMediaUrl(item.imageUrl)}
                            />
                          ) : (
                            <span className="flex h-full w-full items-center justify-center text-slate-400">
                              <MaterialIcon name="image_not_supported" className="text-[20px]" />
                            </span>
                          )}
                        </div>

                        <div className="min-w-0 flex-1">
                          <p className="truncate font-semibold text-slate-950 dark:text-slate-100">
                            {item.productName}
                          </p>
                          <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                            Product ID {String(item.productId)} &middot; {formatCurrency(item.price)} each
                          </p>
                        </div>

                        <div className="flex shrink-0 flex-col items-end gap-1.5">
                          <span className="rounded-full bg-slate-900 px-2.5 py-1 text-sm font-semibold text-white dark:bg-slate-100 dark:text-slate-950">
                            &times;{item.quantity}
                          </span>
                          <p className="text-sm font-semibold text-slate-950 dark:text-slate-100">
                            {formatCurrency(item.lineTotal)}
                          </p>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}

                <div className="space-y-2 border-t border-slate-300 bg-slate-50 px-4 py-4 dark:border-slate-800 dark:bg-slate-900">
                  <div className="flex items-center justify-between gap-4 text-sm text-slate-600 dark:text-slate-300">
                    <span>Subtotal ({totalUnits} units)</span>
                    <span>{formatCurrency(order.subtotal)}</span>
                  </div>
                  {order.discount > 0 ? (
                    <div className="flex items-center justify-between text-sm text-slate-600 dark:text-slate-300">
                      <span>Discount{order.couponCode ? ` (${order.couponCode})` : ''}</span>
                      <span>-{formatCurrency(order.discount)}</span>
                    </div>
                  ) : null}
                  <div className="flex items-center justify-between text-sm text-slate-600 dark:text-slate-300">
                    <span>Delivery charge</span>
                    <span>{order.deliveryCharge > 0 ? formatCurrency(order.deliveryCharge) : 'Free'}</span>
                  </div>
                  <div className="flex items-center justify-between border-t border-slate-300 pt-3 text-lg font-semibold text-slate-950 dark:border-slate-800 dark:text-slate-100">
                    <span>Total price</span>
                    <span>{formatCurrency(order.total)}</span>
                  </div>
                </div>
              </section>

              {/* Customer & delivery */}
              <div className="grid gap-3 sm:grid-cols-2">
                <SectionCard title="Customer">
                  <dl className="space-y-2 text-sm">
                    <div className="flex justify-between gap-4">
                      <dt className="text-slate-600 dark:text-slate-400">Name</dt>
                      <dd className="font-semibold text-slate-950 dark:text-slate-100">{order.customer.name}</dd>
                    </div>
                    <div className="flex justify-between gap-4">
                      <dt className="text-slate-600 dark:text-slate-400">Phone</dt>
                      <dd className="font-semibold text-slate-950 dark:text-slate-100">
                        {order.shippingAddress.phone}
                      </dd>
                    </div>
                    {customerStats ? (
                      <div className="flex justify-between gap-4">
                        <dt className="text-slate-600 dark:text-slate-400">Orders placed</dt>
                        <dd className="font-semibold text-slate-950 dark:text-slate-100">
                          {customerStats.orderCount} order{customerStats.orderCount === 1 ? '' : 's'} &middot;{' '}
                          {formatCurrency(customerStats.lifetimeTotal)}
                        </dd>
                      </div>
                    ) : null}
                  </dl>
                </SectionCard>

                <SectionCard title="Delivery address">
                  <p className="text-sm text-slate-900 dark:text-slate-100">{order.shippingAddress.line1}</p>
                  {order.shippingAddress.city || order.shippingAddress.postalCode ? (
                    <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                      {[order.shippingAddress.city, order.shippingAddress.postalCode]
                        .filter(Boolean)
                        .join(' ')}
                    </p>
                  ) : null}
                  {order.shippingAddress.deliveryArea ? (
                    <p className="mt-2 inline-flex rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                      {deliveryAreaLabel(order.shippingAddress.deliveryArea)}
                    </p>
                  ) : null}
                  {order.note ? (
                    <p className="mt-3 rounded-xl bg-slate-50 px-3 py-2 text-sm text-slate-600 dark:bg-slate-900 dark:text-slate-300">
                      <span className="font-semibold text-slate-900 dark:text-slate-100">Note:</span>{' '}
                      {order.note}
                    </p>
                  ) : null}
                </SectionCard>
              </div>
            </div>

            {/* Actions */}
            <div className="space-y-5 xl:sticky xl:top-0">
              <SectionCard
                title="Order status"
                description="Canceling an order returns its reserved stock to inventory."
              >
                <div className="space-y-3">
                  <select
                    aria-label="Order status"
                    className={fieldClassName}
                    value={statusChoice}
                    onChange={(event) => setStatusChoice(event.target.value as Order['status'])}
                  >
                    {STATUS_OPTIONS.map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={busy || statusChoice === order.status}
                    onClick={() => setStatusConfirm(statusChoice)}
                    className={`${primaryButtonClass} w-full`}
                  >
                    {busy ? 'Saving...' : 'Update status'}
                  </button>
                  {statusChoice === order.status ? (
                    <p className="text-xs text-slate-600 dark:text-slate-400">
                      This order is already {order.status.toLowerCase()}.
                    </p>
                  ) : null}
                </div>
              </SectionCard>

              <form onSubmit={handlePaymentSubmit}>
                <SectionCard
                  title="Payment"
                  description="Record a manual payment such as a bKash transfer."
                >
                  <div className="mb-4">
                    <Badge variant={PAYMENT_BADGE[order.payment.status] ?? 'warning'}>{paymentLabel}</Badge>
                    {order.payment.transactionId ? (
                      <p className="mt-2 rounded-xl bg-slate-50 px-3 py-2 text-sm text-slate-600 dark:bg-slate-900 dark:text-slate-300">
                        {order.payment.methodLabel ?? 'Payment'}:{' '}
                        <span className="font-semibold text-slate-900 dark:text-slate-100">
                          {order.payment.transactionId}
                        </span>
                      </p>
                    ) : (
                      <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
                        No payment recorded yet.
                      </p>
                    )}
                  </div>

                  <div className="space-y-3">
                    <label className="block">
                      <span className="mb-2 block text-xs font-medium uppercase tracking-[0.18em] text-slate-600 dark:text-slate-400">
                        Payment status
                      </span>
                      <select
                        className={fieldClassName}
                        value={paymentStatus}
                        onChange={(event) => setPaymentStatus(event.target.value as Order['payment']['status'])}
                      >
                        {PAYMENT_OPTIONS.map((option) => (
                          <option key={option.value} value={option.value}>
                            {option.label}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="block">
                      <span className="mb-2 block text-xs font-medium uppercase tracking-[0.18em] text-slate-600 dark:text-slate-400">
                        Payment method
                      </span>
                      <input
                        className={fieldClassName}
                        list="order-payment-methods"
                        placeholder="bKash"
                        value={paymentMethod}
                        onChange={(event) => setPaymentMethod(event.target.value)}
                      />
                      <datalist id="order-payment-methods">
                        {PAYMENT_METHODS.map((method) => (
                          <option key={method} value={method} />
                        ))}
                      </datalist>
                    </label>

                    <label className="block">
                      <span className="mb-2 block text-xs font-medium uppercase tracking-[0.18em] text-slate-600 dark:text-slate-400">
                        Transaction ID
                      </span>
                      <input
                        className={fieldClassName}
                        placeholder="e.g. 8HGF2K9L1M"
                        value={transactionId}
                        onChange={(event) => setTransactionId(event.target.value)}
                      />
                    </label>
                  </div>

                  <div className="mt-4 flex gap-3">
                    <button type="submit" disabled={busy} className={`${primaryButtonClass} flex-1`}>
                      {busy ? 'Saving...' : 'Save payment'}
                    </button>
                    {order.payment.status !== 'pending' ? (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => {
                          setPaymentStatus('pending')
                          setPaymentMethod('')
                          setTransactionId('')
                        }}
                        className={secondaryButtonClass}
                      >
                        Clear
                      </button>
                    ) : null}
                  </div>
                </SectionCard>
              </form>
            </div>
          </div>
        </div>

        {/* Footer summary keeps the money visible while scrolling */}
        <footer className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-300 bg-slate-50 px-5 py-4 sm:px-8 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-sm text-slate-600 dark:text-slate-300">
            {order.items.length} line{order.items.length === 1 ? '' : 's'} &middot; {totalUnits} unit
            {totalUnits === 1 ? '' : 's'} ordered
          </p>
          <div className="flex items-center gap-4">
            <div className="text-right">
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-600 dark:text-slate-400">
                Total price
              </p>
              <p className="text-xl font-semibold text-slate-950 dark:text-slate-100">{formatCurrency(order.total)}</p>
            </div>
            <button type="button" onClick={onClose} className={secondaryButtonClass}>
              Close
            </button>
          </div>
        </footer>

        <ConfirmDialog
          cancelLabel="Keep current"
          confirmLabel={isCancelling ? 'Cancel order' : 'Update status'}
          description={
            isCancelling
              ? `Canceling order ${order.number} will release the reserved stock for ${order.items.length} line${order.items.length === 1 ? '' : 's'} (${totalUnits} unit${totalUnits === 1 ? '' : 's'}) back into inventory.`
              : `Change order ${order.number} from ${order.status} to ${statusConfirm}?`
          }
          onCancel={() => setStatusConfirm(null)}
          onConfirm={() => {
            const next = statusConfirm
            setStatusConfirm(null)
            if (next) onChangeStatus(order, next)
          }}
          open={statusConfirm !== null}
          title={isCancelling ? 'Cancel this order?' : 'Update order status?'}
          variant={isCancelling ? 'danger' : 'default'}
        />
      </div>
    </div>,
    document.body
  )
}