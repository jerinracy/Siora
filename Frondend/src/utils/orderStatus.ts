/**
 * Order status presentation for the customer-facing order history.
 *
 * The API stores lowercase, British-spelled values (`cancelled`), while the
 * storefront models use a single union of display strings. Every status the
 * backend can actually produce is mapped explicitly here so a value the UI
 * does not recognise can never leak through as a raw lowercase string, and so
 * the history list, the details page and the cancellation check all read the
 * status from one place.
 *
 * The set below mirrors `ALLOWED_ORDER_STATUSES` in the orders service. Adding
 * a backend status means adding it here too - nothing else invents statuses.
 */

import type { Order } from '../types/models'

/** The single source of truth for "can the customer withdraw this order?". */
export const ORDER_STATUSES: Order['status'][] = [
  'Pending',
  'Confirmed',
  'Processing',
  'Shipped',
  'Delivered',
  'Canceled',
  'Refunded',
]

/**
 * A customer may only cancel an order that has not been picked up yet. This
 * mirrors `CUSTOMER_CANCELLABLE_STATUSES` on the backend - the API re-checks it
 * on every request, so this is a UI affordance and not a permission.
 */
export const CUSTOMER_CANCELLABLE_STATUS: Order['status'] = 'Pending'

/** `cancelled`/`canceled` -> `Canceled`, and so on for every known status. */
const BACKEND_TO_DISPLAY: Record<string, Order['status']> = {
  pending: 'Pending',
  confirmed: 'Confirmed',
  processing: 'Processing',
  shipped: 'Shipped',
  delivered: 'Delivered',
  cancelled: 'Canceled',
  canceled: 'Canceled',
  refunded: 'Refunded',
}

export function displayOrderStatus(status: string): Order['status'] {
  return BACKEND_TO_DISPLAY[String(status).trim().toLowerCase()] ?? 'Pending'
}

/** Only a pending order is cancellable by the customer. */
export function isCancellable(status: Order['status']): boolean {
  return status === CUSTOMER_CANCELLABLE_STATUS
}

/**
 * Status colours, chosen to stay readable on the warm ivory card background and
 * to mean one thing each: amber = waiting on us, sky = moving, emerald = done,
 * slate = closed by us, neutral = not started.
 */
const STATUS_TONE: Record<Order['status'], string> = {
  Pending: 'border-amber-200 bg-amber-50 text-amber-800',
  Confirmed: 'border-sky-200 bg-sky-50 text-sky-800',
  Processing: 'border-sky-200 bg-sky-50 text-sky-800',
  Shipped: 'border-sky-200 bg-sky-50 text-sky-800',
  Delivered: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  Canceled: 'border-stone-300 bg-stone-100 text-stone-600',
  Refunded: 'border-stone-300 bg-stone-100 text-stone-600',
}

export function orderStatusClass(status: Order['status']): string {
  return STATUS_TONE[status] ?? STATUS_TONE.Pending
}

/**
 * One plain-language line per status, shown on the details page so the badge
 * does not have to carry the meaning on its own.
 */
const STATUS_HINT: Record<Order['status'], string> = {
  Pending: 'We have your order and are waiting to confirm it.',
  Confirmed: 'Your order is confirmed and being prepared.',
  Processing: 'Your order is being packed.',
  Shipped: 'Your order is on its way.',
  Delivered: 'Your order has been delivered.',
  Canceled: 'This order was cancelled.',
  Refunded: 'This order was cancelled and refunded.',
}

export function orderStatusHint(status: Order['status']): string {
  return STATUS_HINT[status] ?? STATUS_HINT.Pending
}