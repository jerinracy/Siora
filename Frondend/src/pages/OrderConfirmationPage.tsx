import { useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { MaterialIcon } from '../components/ui/MaterialIcon'
import { SmartImage } from '../components/ui/SmartImage'
import { Button } from '../components/ui/Button'
import { OrderTimeline } from '../components/common/OrderTimeline'
import { OrderService } from '../api/services/OrderService'
import { useToast } from '../context/ToastContext'
import { formatCurrency, formatDate } from '../utils/format'
import { deliveryAreaLabel } from '../utils/deliveryQuote'
import type { Order } from '../types/models'

export function OrderConfirmationPage() {
  const { orderId } = useParams()
  const location = useLocation()
  const navigate = useNavigate()
  const { notify } = useToast()
  const [copied, setCopied] = useState(false)

  const initialOrder = (location.state as { order?: Order } | undefined)?.order

  const { data: order, isLoading, isError } = useQuery({
    queryKey: ['order', orderId],
    queryFn: () => OrderService.getMyOrder(orderId ?? ''),
    initialData:
      initialOrder && String(initialOrder.id) === String(orderId)
        ? initialOrder
        : undefined,
    enabled: Boolean(orderId),
  })

  const handleCopyOrderId = () => {
    if (!order) return
    const idToCopy = order.number || String(order.id)
    navigator.clipboard.writeText(idToCopy)
    setCopied(true)
    notify('Order ID copied to clipboard', 'info')
    setTimeout(() => setCopied(false), 2000)
  }

  if (isLoading) {
    return (
      <main className="mx-auto max-w-4xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="animate-pulse space-y-6 text-center">
          <div className="mx-auto h-16 w-16 rounded-full bg-stone-200" />
          <div className="mx-auto h-8 w-64 rounded bg-stone-200" />
          <div className="mx-auto h-4 w-96 rounded bg-stone-100" />
          <div className="mt-12 h-64 w-full rounded-2xl bg-stone-100" />
        </div>
      </main>
    )
  }

  if (isError || !order) {
    return (
      <main className="mx-auto max-w-2xl px-4 py-20 text-center sm:px-6">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-amber-50 text-amber-600">
          <MaterialIcon name="info" className="text-2xl" />
        </div>
        <h1 className="font-serif text-2xl font-medium text-onyx-black">
          Order Details Unavailable
        </h1>
        <p className="mt-2 text-sm text-stone-600">
          We could not load this order confirmation. If you just placed an order, please check your order history.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Button variant="primary" onClick={() => navigate('/settings/history')}>
            View Order History
          </Button>
          <Button variant="secondary" onClick={() => navigate('/products')}>
            Continue Shopping
          </Button>
        </div>
      </main>
    )
  }

  const orderNumber = order.number || `#${order.id}`
  const isInsideDhaka = order.shippingAddress.deliveryArea === 'inside_dhaka'
  const estimatedDelivery = isInsideDhaka ? '2 – 3 business days' : '3 – 5 business days'

  return (
    <main className="mx-auto max-w-5xl px-4 pb-20 pt-6 sm:px-6 lg:px-8">
      {/* Breadcrumb Navigation */}
      <nav aria-label="Breadcrumb" className="mb-6">
        <ol className="flex items-center gap-2 text-xs uppercase tracking-wider text-stone-500">
          <li>
            <Link to="/" className="transition hover:text-onyx-black">
              Home
            </Link>
          </li>
          <li>
            <MaterialIcon name="chevron_right" className="text-[14px]" />
          </li>
          <li className="font-medium text-onyx-black">Order Confirmation</li>
        </ol>
      </nav>

      {/* Hero Success Confirmation */}
      <section className="relative overflow-hidden rounded-3xl border border-[#e8dfcf] bg-gradient-to-b from-[#fcfaf6] to-[#f7f2ea] p-8 text-center shadow-[0_8px_30px_rgba(201,162,75,0.06)] md:p-12">
        <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-champagne-gold/15 text-champagne-gold ring-8 ring-champagne-gold/10">
          <MaterialIcon name="check" className="text-3xl font-bold" />
        </div>

        <span className="inline-block rounded-full bg-champagne-gold/15 px-3.5 py-1 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#8e6e28]">
          Order Confirmed & Received
        </span>

        <h1 className="mt-3 font-serif text-3xl font-normal italic tracking-tight text-onyx-black sm:text-4xl">
          Thank you for your order
        </h1>

        <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-stone-600 sm:text-base">
          Your luxury fragrance order has been placed successfully. Our atelier team has received your request and is preparing your artisanal package with the utmost care.
        </p>

        {/* Order Identifier Pill */}
        <div className="mt-6 inline-flex flex-wrap items-center justify-center gap-3 rounded-2xl border border-[#e3d8c5] bg-white px-5 py-3 shadow-sm">
          <div className="text-left">
            <span className="block text-[10.5px] font-medium uppercase tracking-wider text-stone-500">
              Order Reference
            </span>
            <span className="font-mono text-sm font-semibold tracking-wide text-onyx-black">
              {orderNumber}
            </span>
          </div>

          <div className="h-6 w-px bg-stone-200" />

          <button
            type="button"
            onClick={handleCopyOrderId}
            className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 bg-stone-50 px-3 py-1.5 text-xs font-medium text-stone-700 transition hover:border-champagne-gold hover:bg-champagne-gold/10 hover:text-champagne-gold"
            title="Copy Order ID"
          >
            <MaterialIcon
              name={copied ? 'done' : 'content_copy'}
              className="text-[15px]"
            />
            {copied ? 'Copied' : 'Copy ID'}
          </button>

          <div className="h-6 w-px bg-stone-200" />

          <div className="text-left">
            <span className="block text-[10.5px] font-medium uppercase tracking-wider text-stone-500">
              Placed On
            </span>
            <span className="text-xs font-medium text-stone-700">
              {formatDate(order.createdAt)}
            </span>
          </div>
        </div>
      </section>

      {/* Order Processing Timeline */}
      <section className="mt-8">
        <OrderTimeline status={order.status} />
      </section>

      {/* Order Breakdown & Customer Information */}
      <div className="mt-8 grid gap-8 lg:grid-cols-12">
        {/* Left Column: Items & Delivery Promise (7 cols) */}
        <div className="space-y-6 lg:col-span-7">
          {/* Order Items */}
          <div className="rounded-2xl border border-[#e9e1d3] bg-white p-6 shadow-sm">
            <h2 className="mb-4 font-serif text-lg font-medium text-onyx-black">
              Artisanal Selections ({order.items.length})
            </h2>

            <ul className="divide-y divide-[#f0ebd5]">
              {order.items.map((item) => (
                <li key={item.id} className="flex items-center gap-4 py-4 first:pt-0 last:pb-0">
                  <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl border border-[#ece5d8] bg-[#fdfbf7]">
                    {item.imageUrl ? (
                      <SmartImage
                        src={item.imageUrl}
                        alt={item.productName}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-stone-300">
                        <MaterialIcon name="image_not_supported" className="text-xl" />
                      </div>
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-onyx-black">
                      {item.productName}
                    </p>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-stone-500">
                      <span>{formatCurrency(item.price)} each</span>
                      <span>•</span>
                      <span className="font-medium text-stone-700">Qty: {item.quantity}</span>
                    </div>
                  </div>

                  <div className="text-right">
                    <span className="text-sm font-semibold tabular-nums text-onyx-black">
                      {formatCurrency(item.lineTotal ?? item.price * item.quantity)}
                    </span>
                  </div>
                </li>
              ))}
            </ul>

            {order.note && (
              <div className="mt-5 rounded-xl border border-dashed border-[#e0d6c4] bg-[#fbf9f5] p-3.5 text-xs">
                <span className="font-semibold text-onyx-black">Delivery Instructions: </span>
                <span className="text-stone-600">{order.note}</span>
              </div>
            )}
          </div>

          {/* Delivery Promise & Packaging Assurance */}
          <div className="rounded-2xl border border-[#e4dcce] bg-gradient-to-br from-[#fbf9f4] to-[#f5efe3] p-5">
            <div className="flex items-start gap-3.5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-champagne-gold/20 text-[#8e6e28]">
                <MaterialIcon name="local_shipping" className="text-xl" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-onyx-black">
                  Estimated Delivery: {estimatedDelivery}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-stone-600">
                  Every SIORA bottle is encased in custom-padded artisanal luxury boxes to preserve fragrance temperature and protect during transport.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Shipping, Totals & Concierge Support (5 cols) */}
        <div className="space-y-6 lg:col-span-5">
          {/* Shipping Address */}
          <div className="rounded-2xl border border-[#e9e1d3] bg-white p-6 shadow-sm">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-serif text-lg font-medium text-onyx-black">
                Shipping Destination
              </h2>
              {order.shippingAddress.deliveryArea && (
                <span className="rounded-md bg-[#f2ebd0] px-2 py-0.5 text-[10.5px] font-semibold uppercase tracking-wider text-[#7a6339]">
                  {deliveryAreaLabel(order.shippingAddress.deliveryArea)}
                </span>
              )}
            </div>

            <div className="space-y-1 text-xs leading-relaxed text-stone-600">
              <p className="text-sm font-semibold text-onyx-black">
                {order.shippingAddress.name}
              </p>
              <p>{order.shippingAddress.line1}</p>
              <p>
                {[order.shippingAddress.city, order.shippingAddress.postalCode]
                  .filter(Boolean)
                  .join(', ')}
              </p>
              {order.shippingAddress.phone && (
                <p className="pt-1 font-medium text-onyx-black">
                  Phone: {order.shippingAddress.phone}
                </p>
              )}
            </div>
          </div>

          {/* Payment & Order Summary */}
          <div className="rounded-2xl border border-[#e9e1d3] bg-white p-6 shadow-sm">
            <h2 className="mb-3 font-serif text-lg font-medium text-onyx-black">
              Payment Summary
            </h2>

            <dl className="space-y-2 text-xs">
              <div className="flex justify-between text-stone-600">
                <span>Subtotal</span>
                <span className="font-medium text-onyx-black tabular-nums">
                  {formatCurrency(order.subtotal)}
                </span>
              </div>

              {order.discount > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>Discount</span>
                  <span className="font-medium tabular-nums">
                    -{formatCurrency(order.discount)}
                  </span>
                </div>
              )}

              <div className="flex justify-between text-stone-600">
                <span>Delivery Charge</span>
                <span className="font-medium text-onyx-black tabular-nums">
                  {order.deliveryCharge === 0 ? 'Free' : formatCurrency(order.deliveryCharge)}
                </span>
              </div>

              <div className="border-t border-[#ede6d8] pt-2">
                <div className="flex items-baseline justify-between">
                  <span className="text-sm font-semibold text-onyx-black">Total Amount</span>
                  <span className="text-lg font-bold text-onyx-black tabular-nums">
                    {formatCurrency(order.total)}
                  </span>
                </div>
              </div>

              <div className="mt-2 rounded-lg bg-stone-50 px-3 py-2 text-[11px] text-stone-500">
                <span className="font-medium text-onyx-black">Payment Method: </span>
                {order.payment.methodLabel || 'Cash on Delivery (Pay upon arrival)'}
              </div>
            </dl>
          </div>

          {/* Concierge & Customer Care Support Card */}
          <div className="rounded-2xl border border-champagne-gold/30 bg-[#fdfbf7] p-6 shadow-sm">
            <div className="flex items-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-champagne-gold/20 text-[#8e6e28]">
                <MaterialIcon name="support_agent" className="text-xl" />
              </div>
              <div>
                <h3 className="font-serif text-base font-medium text-onyx-black">
                  Atelier Concierge Care
                </h3>
                <p className="mt-1 text-xs text-stone-600">
                  Need to modify delivery instructions or inquire about your parcel? Our dedicated concierge is at your service.
                </p>
              </div>
            </div>

            <div className="mt-4 space-y-2 border-t border-[#eee6d6] pt-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-stone-500">Concierge Desk:</span>
                <a
                  href="mailto:concierge@siora.com"
                  className="font-medium text-champagne-gold transition hover:underline"
                >
                  concierge@siora.com
                </a>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-stone-500">Hotline:</span>
                <a
                  href="tel:+8801700000000"
                  className="font-medium text-onyx-black transition hover:text-champagne-gold"
                >
                  +880 1700-000000
                </a>
              </div>
              <div className="flex items-center justify-between text-stone-500">
                <span>Support Hours:</span>
                <span>10:00 AM – 8:00 PM (Daily)</span>
              </div>
            </div>

            <p className="mt-3 text-[11px] italic text-stone-500">
              * Please mention your order reference <span className="font-semibold text-onyx-black">{orderNumber}</span> for priority support.
            </p>
          </div>
        </div>
      </div>

      {/* Action Footer Buttons */}
      <div className="mt-10 flex flex-wrap items-center justify-center gap-4 border-t border-[#ede6d8] pt-8">
        <Button
          variant="primary"
          onClick={() => navigate(`/settings/history/${order.id}`)}
          className="h-11 px-6 text-xs uppercase tracking-widest"
        >
          <MaterialIcon name="local_shipping" className="mr-1.5 text-base" />
          Track Order In History
        </Button>

        <Button
          variant="secondary"
          onClick={() => navigate('/products')}
          className="h-11 px-6 text-xs uppercase tracking-widest"
        >
          Continue Shopping
        </Button>
      </div>
    </main>
  )
}
