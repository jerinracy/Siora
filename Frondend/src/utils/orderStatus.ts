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

import type { Order, OrderStatus } from '../types/models'

export interface TimelineStepInfo {
  step: number
  key: string
  label: string
  description: string
}

export const ORDER_TIMELINE_STEPS: TimelineStepInfo[] = [
  { step: 1, key: 'Pending', label: 'Order Placed', description: 'Order received and confirmed' },
  { step: 2, key: 'Processing', label: 'Processing', description: 'Order verification & processing' },
  { step: 3, key: 'Packaging', label: 'Packaging', description: 'Careful packaging & inspection' },
  { step: 4, key: 'Shipped', label: 'Shipped', description: 'Handed over to courier partner' },
  { step: 5, key: 'In Transit', label: 'In Transit', description: 'Package on the move between hubs' },
  { step: 6, key: 'Out for Delivery', label: 'Out for Delivery', description: 'With courier agent for delivery' },
  { step: 7, key: 'Delivered', label: 'Delivered', description: 'Delivered successfully to recipient' },
]

export const ORDER_STATUSES: OrderStatus[] = [
  'Pending',
  'Confirmed',
  'Processing',
  'Packaging',
  'Shipped',
  'In Transit',
  'Out for Delivery',
  'Delivered',
  'Canceled',
  'Refunded',
]

export const CUSTOMER_CANCELLABLE_STATUS: OrderStatus = 'Pending'

const BACKEND_TO_DISPLAY: Record<string, OrderStatus> = {
  pending: 'Pending',
  'order placed': 'Pending',
  order_placed: 'Pending',
  confirmed: 'Confirmed',
  processing: 'Processing',
  packaging: 'Packaging',
  shipped: 'Shipped',
  'in transit': 'In Transit',
  in_transit: 'In Transit',
  'out for delivery': 'Out for Delivery',
  out_for_delivery: 'Out for Delivery',
  delivered: 'Delivered',
  cancelled: 'Canceled',
  canceled: 'Canceled',
  refunded: 'Refunded',
}

export function displayOrderStatus(status: string): OrderStatus {
  return BACKEND_TO_DISPLAY[String(status).trim().toLowerCase()] ?? 'Pending'
}

export function isCancellable(status: OrderStatus): boolean {
  return status === CUSTOMER_CANCELLABLE_STATUS
}

export function getOrderStepIndex(status: OrderStatus): number {
  switch (status) {
    case 'Pending':
      return 1
    case 'Confirmed':
      return 1
    case 'Processing':
      return 2
    case 'Packaging':
      return 3
    case 'Shipped':
      return 4
    case 'In Transit':
      return 5
    case 'Out for Delivery':
      return 6
    case 'Delivered':
      return 7
    default:
      return 0 // Canceled / Refunded
  }
}

const STATUS_TONE: Record<OrderStatus, string> = {
  Pending: 'border-amber-200 bg-amber-50 text-amber-800',
  Confirmed: 'border-sky-200 bg-sky-50 text-sky-800',
  Processing: 'border-blue-200 bg-blue-50 text-blue-800',
  Packaging: 'border-indigo-200 bg-indigo-50 text-indigo-800',
  Shipped: 'border-purple-200 bg-purple-50 text-purple-800',
  'In Transit': 'border-sky-200 bg-sky-50 text-sky-800',
  'Out for Delivery': 'border-amber-200 bg-amber-50 text-amber-800',
  Delivered: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  Canceled: 'border-rose-200 bg-rose-50 text-rose-700',
  Refunded: 'border-stone-300 bg-stone-100 text-stone-600',
}

export function orderStatusClass(status: OrderStatus): string {
  return STATUS_TONE[status] ?? STATUS_TONE.Pending
}

const STATUS_HINT: Record<OrderStatus, string> = {
  Pending: 'We have received your order.',
  Confirmed: 'Your order is confirmed and queued for processing.',
  Processing: 'Your items are being prepared.',
  Packaging: 'Your fragrance is carefully packaged and quality checked.',
  Shipped: 'Your order has been shipped with our delivery courier.',
  'In Transit': 'Your package is on its way to your destination.',
  'Out for Delivery': 'The delivery agent is out for delivery today.',
  Delivered: 'Your order has been delivered successfully.',
  Canceled: 'This order was cancelled.',
  Refunded: 'This order was cancelled and refunded.',
}

export function orderStatusHint(status: OrderStatus): string {
  return STATUS_HINT[status] ?? STATUS_HINT.Pending
}