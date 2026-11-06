import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { isAxiosError } from 'axios'
import { useNavigate, useParams } from 'react-router-dom'
import { AccountSettingsShell } from '../components/common/AccountSettingsShell'
import { Button } from '../components/ui/Button'
import { ConfirmDialog } from '../components/ui/ConfirmDialog'
import { MaterialIcon } from '../components/ui/MaterialIcon'
import { SmartImage } from '../components/ui/SmartImage'
import { OrderTimeline } from '../components/common/OrderTimeline'
import { OrderService } from '../api/services/OrderService'
import { useToast } from '../context/ToastContext'
import { HISTORY_MENU_ID, type SettingsTab } from '../hooks/useAccountSettings'
import { useOrderHistory } from '../hooks/useOrderHistory'
import { isCancellable, orderStatusHint } from '../utils/orderStatus'
import { deliveryAreaLabel } from '../utils/deliveryQuote'
import { formatCurrency, formatDate } from '../utils/format'
import type { Order } from '../types/models'

/** Line thumbnail. Falls back when the product was deleted after the order. */
function LineThumbnail({ item }: { item: Order['items'][number] }) {
  if (!item.imageUrl) {
    return (
      <span
        aria-hidden="true"
        className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl bg-[#f1ece3] text-stone-400"
      >
        <MaterialIcon name="image_not_supported" className="text-[20px]" />
      </span>
    )
  }

  return (
    <SmartImage
      alt={item.productName}
      className="h-16 w-16 shrink-0 rounded-xl border border-[#ece5d8]"
      fallback={<MaterialIcon name="image_not_supported" className="text-[20px]" />}
      imgClassName="h-full w-full object-cover"
      src={item.imageUrl}
    />
  )
}

function OrderStatusBadge({ status }: { status: Order['status'] }) {
  return (
    <span className="inline-flex shrink-0 items-center rounded-full border border-[#ded4c2] bg-[#f6efe3] px-3 py-1 text-[10.5px] font-semibold uppercase tracking-[0.16em] text-[#7a6339]">
      {status}
    </span>
  )
}

/** Label/value row used by the delivery and payment detail lists. */
function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 py-[7px]">
      <dt className="text-[12px] text-stone-500">{label}</dt>
      <dd className="min-w-0 break-words text-right text-[13px] font-medium text-onyx-black">
        {value}
      </dd>
    </div>
  )
}

function PriceRow({
  label,
  value,
  emphasis = false,
  muted = false,
}: {
  label: string
  value: string
  emphasis?: boolean
  muted?: boolean
}) {
  return (
    <div
      className={`flex items-baseline justify-between gap-3 py-[7px] ${
        emphasis ? 'text-[13px] font-semibold text-onyx-black' : 'text-[13px] text-stone-600'
      }`}
    >
      <span>{label}</span>
      <span
        className={`whitespace-nowrap tabular-nums ${
          muted ? 'text-stone-400' : emphasis ? 'text-[19px] font-semibold text-onyx-black' : 'font-medium text-onyx-black'
        }`}
      >
        {value}
      </span>
    </div>
  )
}

const PAYMENT_LABELS: Record<Order['payment']['status'], string> = {
  pending: 'Awaiting payment',
  paid: 'Paid',
  refunded: 'Refunded',
  failed: 'Failed',
}

function DetailsSkeleton() {
  return (
    <div aria-hidden="true" className="animate-pulse space-y-6">
      <div className="space-y-2 border-b border-[#efe8dc] pb-5">
        <div className="h-2.5 w-16 rounded bg-stone-200" />
        <div className="h-6 w-48 rounded bg-stone-200" />
        <div className="h-3 w-56 rounded bg-stone-100" />
      </div>
      <div className="space-y-4">
        {[0, 1].map((row) => (
          <div key={row} className="flex gap-4">
            <div className="h-16 w-16 rounded-xl bg-stone-100" />
            <div className="flex-1 space-y-2">
              <div className="h-3.5 w-40 rounded bg-stone-200" />
              <div className="h-2.5 w-24 rounded bg-stone-100" />
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

/**
 * Settings → History → Order details.
 *
 * Everything shown is the order's own record: line prices are the ones stored at
 * purchase, the delivery block is the snapshot taken at checkout rather than the
 * customer's current address book entry, and the money is never recomputed from
 * today's catalogue or delivery settings.
 */
export function OrderDetailsPage() {
  const { orderId } = useParams<{ orderId: string }>()
  const navigate = useNavigate()
  const { notify } = useToast()
  const {
    cancelOrder,
    isCancelling,
    cancelError,
    isCancelConflict,
    resetCancel,
    refreshOrder,
  } = useOrderHistory()

  const [confirming, setConfirming] = useState(false)

  const orderQuery = useQuery({
    queryKey: ['account', 'order', String(orderId)],
    queryFn: () => OrderService.getMyOrder(orderId as string),
    enabled: Boolean(orderId),
    retry: 1,
    // The cancel affordance depends on this status, so it must not sit stale in
    // the cache while an admin works on the order.
    staleTime: 0,
    refetchOnWindowFocus: true,
  })

  const order = orderQuery.data
  const handleSelectTab = (tab: SettingsTab) => navigate(`/settings?tab=${tab}`)

  /**
   * Re-read the order before offering to cancel it.
   *
   * The button reflects the status last seen, which may be minutes old if an
   * admin has confirmed the order since. Re-reading here means the dialog is
   * only ever shown for an order that is still pending, and the refusal is
   * explained before the customer commits to anything.
   */
  const handleOpenCancel = async () => {
    resetCancel()
    const { data } = await orderQuery.refetch()

    if (data && !isCancellable(data.status)) {
      notify('This order can no longer be cancelled because its status has changed.', 'error')
      return
    }

    setConfirming(true)
  }

  const handleConfirmCancel = async () => {
    setConfirming(false)
    if (!order) return

    try {
      await cancelOrder(order.id)
      notify(`Order ${order.number} has been cancelled.`)
    } catch (error) {
      // A 409 means the order moved on while the dialog was open - re-read it so
      // the page shows the status the backend actually holds.
      if (isAxiosError(error) && error.response?.status === 409) {
        await refreshOrder(order.id)
        notify('This order can no longer be cancelled because its status has changed.', 'error')
        return
      }
      notify('We could not cancel this order. Please try again.', 'error')
    }
  }

  return (
    <AccountSettingsShell
      activeSection={HISTORY_MENU_ID}
      onSelectTab={handleSelectTab}
      title="Order History"
      description="View and manage your orders."
      trail={['Home', 'Settings', 'History', order?.number ?? 'Order']}
    >
      <button
        type="button"
        onClick={() => navigate('/settings/history')}
        className="mb-5 inline-flex items-center gap-1.5 rounded-sm text-[13px] font-medium text-stone-600 transition-colors hover:text-onyx-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-champagne-gold/70 focus-visible:ring-offset-2"
      >
        <MaterialIcon name="arrow_back" className="text-[16px]" />
        Back to Order History
      </button>

      {orderQuery.isLoading ? (
        <DetailsSkeleton />
      ) : orderQuery.isError || !order ? (
        /* Unavailable: either it never existed, or it is not this customer's.
           Both render the same so the page never confirms someone else's order. */
        <div className="py-8 text-center">
          <MaterialIcon name="search_off" className="text-[30px] text-stone-400" />
          <p className="mt-3 text-[15px] font-medium text-onyx-black">Order unavailable</p>
          <p className="mx-auto mt-2 max-w-sm text-[13px] leading-relaxed text-on-surface-variant">
            We couldn't find that order in your history. It may have been removed, or the link may
            be incorrect.
          </p>
          <Button
            type="button"
            className="mt-5 h-11"
            onClick={() => navigate('/settings/history')}
          >
            Back to Order History
          </Button>
        </div>
      ) : (
        <>
          {/* A. Header */}
          <header className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3 border-b border-[#efe8dc] pb-5">
            <div className="min-w-0">
              <p className="text-[10.5px] font-medium uppercase tracking-[0.18em] text-stone-500">
                Order
              </p>
              <h2 className="mt-1 break-words font-headline-md text-xl text-onyx-black md:text-2xl">
                {order.number}
              </h2>
              <p className="mt-1.5 text-[13px] text-on-surface-variant">
                Placed {formatDate(order.createdAt)} &middot; {orderStatusHint(order.status)}
              </p>
            </div>
            <OrderStatusBadge status={order.status} />
          </header>

          {/* Cancellation error banner */}
          {cancelError && !isCancelConflict ? (
            <p
              role="alert"
              className="mt-5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-[13px] leading-relaxed text-red-700"
            >
              We could not cancel this order. Please try again.
            </p>
          ) : null}

          {/* Order Processing Timeline */}
          <OrderTimeline status={order.status} createdAt={order.createdAt} className="mt-6" />

          <div className="mt-6 space-y-6">
            {/* B. Ordered products */}
            <section>
              <h3 className="mb-3 text-[11px] font-semibold uppercase tracking-[0.18em] text-on-surface-variant">
                Items ordered
              </h3>

              {order.items.length === 0 ? (
                <p className="rounded-xl border border-dashed border-[#e2d9c8] bg-[#fdfbf7] px-4 py-6 text-center text-[13px] text-stone-500">
                  No line items recorded for this order.
                </p>
              ) : (
                <ul className="divide-y divide-[#f2ece1]">
                  {order.items.map((item) => (
                    <li className="flex items-start gap-3.5 py-3.5 first:pt-0" key={String(item.id)}>
                      <LineThumbnail item={item} />

                      <div className="min-w-0 flex-1">
                        <p className="break-words text-[14px] font-medium leading-snug text-onyx-black">
                          {item.productName}
                        </p>
                        <p className="mt-1 text-[12px] text-stone-500">
                          {formatCurrency(item.price)} each &middot; Qty {item.quantity}
                        </p>
                      </div>

                      <p className="shrink-0 whitespace-nowrap text-[14px] font-semibold tabular-nums text-onyx-black">
                        {formatCurrency(item.lineTotal)}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {/* C + D + E, side by side on wide screens */}
            <div className="grid gap-6 lg:grid-cols-2 lg:gap-8">
              {/* C. Price breakdown */}
              <section>
                <h3 className="mb-3 text-[11px] font-semibold uppercase tracking-[0.18em] text-on-surface-variant">
                  Price breakdown
                </h3>
                <div className="border-t border-[#eee7da] pt-1">
                  <PriceRow label="Subtotal" value={formatCurrency(order.subtotal)} />
                  {order.discount > 0 ? (
                    <PriceRow
                      label={order.couponCode ? `Discount (${order.couponCode})` : 'Discount'}
                      value={`−${formatCurrency(order.discount)}`}
                    />
                  ) : null}
                  <PriceRow
                    label="Delivery charge"
                    value={order.deliveryCharge > 0 ? formatCurrency(order.deliveryCharge) : 'Free'}
                  />
                  <div className="mt-1.5 border-t border-[#e6ddcd] pt-3.5">
                    <PriceRow emphasis label="Total" value={formatCurrency(order.total)} />
                  </div>
                </div>
              </section>

              <div className="space-y-6">
                {/* D. Delivery information */}
                <section>
                  <h3 className="mb-3 text-[11px] font-semibold uppercase tracking-[0.18em] text-on-surface-variant">
                    Delivery information
                  </h3>
                  <dl className="border-t border-[#eee7da] pt-1">
                    <DetailRow label="Recipient" value={order.shippingAddress.name} />
                    {order.shippingAddress.phone ? (
                      <DetailRow label="Phone" value={order.shippingAddress.phone} />
                    ) : null}
                    {order.customer.email ? (
                      <DetailRow label="Email" value={order.customer.email} />
                    ) : null}
                    <DetailRow label="Address" value={order.shippingAddress.line1} />
                    {order.shippingAddress.city || order.shippingAddress.postalCode ? (
                      <DetailRow
                        label="Locality"
                        value={[order.shippingAddress.city, order.shippingAddress.postalCode]
                          .filter(Boolean)
                          .join(', ')}
                      />
                    ) : null}
                    {order.shippingAddress.deliveryArea ? (
                      <DetailRow
                        label="Delivery zone"
                        value={deliveryAreaLabel(order.shippingAddress.deliveryArea)}
                      />
                    ) : null}
                  </dl>

                  {order.note ? (
                    <p className="mt-3 rounded-lg bg-[#fdfbf7] px-3 py-2 text-[13px] leading-relaxed text-stone-600">
                      <span className="font-medium text-onyx-black">Note:</span> {order.note}
                    </p>
                  ) : null}
                </section>

                {/* E. Payment information */}
                <section>
                  <h3 className="mb-3 text-[11px] font-semibold uppercase tracking-[0.18em] text-on-surface-variant">
                    Payment
                  </h3>
                  <dl className="border-t border-[#eee7da] pt-1">
                    <DetailRow
                      label="Status"
                      value={PAYMENT_LABELS[order.payment.status] ?? order.payment.status}
                    />
                    {/* Only ever the method and reference staff recorded - never any
                        gateway credential or internal payload. */}
                    {order.payment.methodLabel ? (
                      <DetailRow label="Method" value={order.payment.methodLabel} />
                    ) : null}
                    {order.payment.transactionId ? (
                      <DetailRow label="Transaction ID" value={order.payment.transactionId} />
                    ) : null}
                  </dl>
                </section>
              </div>
            </div>
          </div>

          {/* F. Cancellation action */}
          {isCancellable(order.status) ? (
            <div className="mt-7 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-t border-[#efe8dc] pt-5">
              <p className="max-w-md text-[12.5px] leading-relaxed text-stone-500">
                You can cancel this order while it is still pending. Once it has been confirmed it
                can no longer be cancelled here.
              </p>
              <Button
                type="button"
                variant="danger"
                className="h-11 shrink-0"
                disabled={isCancelling}
                onClick={() => void handleOpenCancel()}
              >
                {isCancelling ? 'Cancelling…' : 'Cancel Order'}
              </Button>
            </div>
          ) : null}

          <ConfirmDialog
            open={confirming}
            title="Cancel this order?"
            variant="danger"
            confirmLabel="Cancel order"
            cancelLabel="Keep order"
            description={
              <>
                You are about to cancel order{' '}
                <span className="font-semibold text-onyx-black">{order.number}</span>. This cannot
                be undone from here.
              </>
            }
            onCancel={() => setConfirming(false)}
            onConfirm={() => void handleConfirmCancel()}
          />
        </>
      )}
    </AccountSettingsShell>
  )
}