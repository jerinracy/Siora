import { Link, useNavigate } from 'react-router-dom'
import { AccountSettingsShell } from '../components/common/AccountSettingsShell'
import { StateView } from '../components/common/StateView'
import { Button } from '../components/ui/Button'
import { MaterialIcon } from '../components/ui/MaterialIcon'
import { SmartImage } from '../components/ui/SmartImage'
import { HISTORY_MENU_ID, type SettingsTab } from '../hooks/useAccountSettings'
import { useOrderHistory } from '../hooks/useOrderHistory'
import { orderStatusClass } from '../utils/orderStatus'
import { formatCurrency, formatDate } from '../utils/format'
import type { Order } from '../types/models'

/** How many product thumbnails a list row shows before it summarises the rest. */
const PREVIEW_LIMIT = 3

/**
 * Thumbnail for one line in the compact list preview.
 *
 * Order lines keep their own name and price even when the product has since
 * been deleted, so the fallback is a neutral tile keyed on the line's id rather
 * than a broken-image glyph.
 */
function OrderPreviewThumb({ item }: { item: Order['items'][number] }) {
  if (!item.imageUrl) {
    return (
      <span
        aria-hidden="true"
        className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-[#f1ece3] text-stone-400"
      >
        <MaterialIcon name="image_not_supported" className="text-[18px]" />
      </span>
    )
  }

  return (
    <SmartImage
      alt={item.productName}
      className="h-14 w-14 shrink-0 rounded-xl border border-[#ece5d8]"
      fallback={<MaterialIcon name="image_not_supported" className="text-[18px]" />}
      imgClassName="h-full w-full object-cover"
      src={item.imageUrl}
    />
  )
}

/** Compact status pill. The colour carries meaning; the label carries the word. */
export function OrderStatusBadge({ status }: { status: Order['status'] }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center rounded-full border px-2.5 py-1 text-[10.5px] font-semibold uppercase tracking-[0.14em] ${orderStatusClass(status)}`}
    >
      {status}
    </span>
  )
}

function OrderRow({ order }: { order: Order }) {
  const navigate = useNavigate()
  const totalUnits = order.items.reduce((sum, item) => sum + item.quantity, 0)
  const preview = order.items.slice(0, PREVIEW_LIMIT)
  const remainingLines = order.items.length - preview.length

  // The whole row is the link target; the nested View details link stops its own
  // click from reaching the row, so one click never fires two navigations.
  const open = () => navigate(`/settings/history/${order.id}`)

  return (
    <li className="border-b border-[#efe8dc] last:border-b-0">
      <div
        role="link"
        tabIndex={0}
        onClick={open}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault()
            open()
          }
        }}
        className="block cursor-pointer px-4 py-4 transition-colors hover:bg-[#fdfbf7] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-champagne-gold/70 sm:px-5"
      >
        {/* Reference, date, status */}
        <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
          <div className="min-w-0">
            <p className="text-[10.5px] font-medium uppercase tracking-[0.18em] text-stone-500">
              Order
            </p>
            <p className="mt-0.5 truncate text-[14px] font-semibold text-onyx-black">
              {order.number}
            </p>
            <p className="mt-0.5 text-[12px] text-stone-500">{formatDate(order.createdAt)}</p>
          </div>

          <div className="flex flex-col items-start gap-2 sm:items-end">
            <OrderStatusBadge status={order.status} />
            <p className="text-[16px] font-semibold tabular-nums text-onyx-black">
              {formatCurrency(order.total)}
            </p>
          </div>
        </div>

        {/* Compact product preview */}
        <div className="mt-3.5 flex items-center gap-3">
          <div className="flex shrink-0 -space-x-2">
            {preview.map((item) => (
              <div key={String(item.id)} className="rounded-xl ring-2 ring-pure-white">
                <OrderPreviewThumb item={item} />
              </div>
            ))}
          </div>

          <div className="min-w-0 flex-1">
            <p className="truncate text-[13px] font-medium text-onyx-black">
              {preview[0]?.productName ?? 'No products recorded'}
            </p>
            <p className="mt-0.5 text-[12px] text-stone-500">
              {remainingLines > 0
                ? `${totalUnits} item${totalUnits === 1 ? '' : 's'} · ${preview.length} product${preview.length === 1 ? '' : 's'} shown, ${remainingLines} more`
                : `${totalUnits} item${totalUnits === 1 ? '' : 's'}`}
            </p>
          </div>

          {/* Nested interactive element: stop the click reaching the row. */}
          <Link
            to={`/settings/history/${order.id}`}
            onClick={(event) => event.stopPropagation()}
            className="inline-flex h-9 shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-[#ded4c2] px-3 text-[11px] font-medium uppercase tracking-[0.14em] text-onyx-black transition-colors hover:border-champagne-gold hover:text-[#8a6d24] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-champagne-gold/70 focus-visible:ring-offset-2"
          >
            View details
            <MaterialIcon name="chevron_right" className="text-[16px]" />
          </Link>
        </div>
      </div>
    </li>
  )
}

/** Placeholder rows that hold the list's shape while the orders load. */
function OrderListSkeleton() {
  return (
    <div aria-hidden="true" className="animate-pulse">
      {[0, 1, 2].map((row) => (
        <div key={row} className="border-b border-[#efe8dc] px-4 py-4 last:border-b-0 sm:px-5">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-2">
              <div className="h-2.5 w-12 rounded bg-stone-200" />
              <div className="h-3.5 w-36 rounded bg-stone-200" />
              <div className="h-2.5 w-24 rounded bg-stone-100" />
            </div>
            <div className="space-y-2 text-right">
              <div className="h-5 w-20 rounded-full bg-stone-200" />
              <div className="h-3.5 w-20 rounded bg-stone-200" />
            </div>
          </div>
          <div className="mt-3.5 flex items-center gap-3">
            <div className="h-14 w-14 rounded-xl bg-stone-100" />
            <div className="space-y-2">
              <div className="h-3 w-40 rounded bg-stone-200" />
              <div className="h-2.5 w-20 rounded bg-stone-100" />
            </div>
          </div>
        </div>
      ))}
    </div>
  )
}

/**
 * Settings → History.
 *
 * Lists the signed-in customer's own orders, newest first. The data comes from
 * the customer-scoped `/account/orders` endpoint, so it can only ever contain
 * this account's orders.
 */
export function OrderHistoryPage() {
  const navigate = useNavigate()
  const { orders, isLoading, isError, refetch } = useOrderHistory()

  // The tab lives on the settings page, so these hand the choice over to it.
  const handleSelectTab = (tab: SettingsTab) => navigate(`/settings?tab=${tab}`)

  return (
    <AccountSettingsShell
      activeSection={HISTORY_MENU_ID}
      onSelectTab={handleSelectTab}
      title="Order History"
      description="View and manage your orders."
      trail={['Home', 'Settings', 'History']}
    >
      {isLoading ? (
        <OrderListSkeleton />
      ) : isError ? (
        <div className="py-6 text-center">
          <p className="text-[15px] font-medium text-onyx-black">
            We couldn't load your orders
          </p>
          <p className="mx-auto mt-2 max-w-sm text-[13px] leading-relaxed text-on-surface-variant">
            Something went wrong while fetching your order history. Please try again.
          </p>
          <Button type="button" className="mt-5 h-11" onClick={() => void refetch()}>
            Try again
          </Button>
        </div>
      ) : orders.length === 0 ? (
        <StateView
          title="You haven't placed any orders yet"
          description="When you order a fragrance it will appear here, with its status and everything you paid."
          actionLabel="Continue shopping"
          onAction={() => navigate('/products')}
          icon="history"
        />
      ) : (
        <>
          <div className="mb-5 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-outline-variant/30 pb-4">
            <h2 className="font-headline-md text-xl text-onyx-black md:text-2xl">
              Your orders
            </h2>
            <p className="text-[13px] text-on-surface-variant">
              {orders.length} order{orders.length === 1 ? '' : 's'}
            </p>
          </div>

          <ul className="-mx-4 overflow-hidden rounded-2xl border border-[#e9e1d3] sm:-mx-5">
            {orders.map((order) => (
              <OrderRow key={String(order.id)} order={order} />
            ))}
          </ul>
        </>
      )}
    </AccountSettingsShell>
  )
}