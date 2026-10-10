/**
 * Delivery pricing rules shared by the checkout UI.
 *
 * The amounts always come from the admin-configured `DeliveryCharges` fetched
 * from the backend - nothing here hardcodes a price. The backend recomputes the
 * same figure from its own configuration when the order is placed, so this is a
 * quote for display, never a source of truth.
 */

import type { DeliveryArea, DeliveryCharges } from '../types/models'

export const DELIVERY_AREA_LABELS: Record<DeliveryArea, string> = {
  inside_dhaka: 'Inside Dhaka',
  outside_dhaka: 'Outside Dhaka',
}

export function deliveryAreaLabel(area: DeliveryArea): string {
  return DELIVERY_AREA_LABELS[area] ?? DELIVERY_AREA_LABELS.inside_dhaka
}

export function isDeliveryArea(value: unknown): value is DeliveryArea {
  return value === 'inside_dhaka' || value === 'outside_dhaka'
}

/** The configured charge for one area, before the free-delivery threshold. */
export function chargeForArea(charges: DeliveryCharges, area: DeliveryArea): number {
  return area === 'outside_dhaka'
    ? charges.outsideDhakaCharge
    : charges.insideDhakaCharge
}

/** Charge to add to a subtotal for the chosen delivery area. */
export function deliveryChargeFor(
  charges: DeliveryCharges,
  area: DeliveryArea,
  subtotal: number,
): number {
  if (subtotal >= charges.freeShippingMinSubtotal) return 0
  return chargeForArea(charges, area)
}

/** Final total shown in the summary: subtotal + delivery (minus any discount). */
export function checkoutTotalFor(
  charges: DeliveryCharges,
  area: DeliveryArea,
  subtotal: number,
  discount = 0,
): number {
  return subtotal - discount + deliveryChargeFor(charges, area, subtotal - discount)
}