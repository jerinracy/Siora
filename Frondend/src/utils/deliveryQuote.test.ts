/**
 * Delivery quote tests, run with Node's built-in test runner:
 *
 *   node --test --experimental-strip-types src/utils/deliveryQuote.test.ts
 *
 * These cover the pricing rule the checkout summary renders, in particular that
 * the displayed charge always comes from the fetched admin configuration.
 */

import assert from 'node:assert/strict'
import { test } from 'node:test'

import {
  chargeForArea,
  checkoutTotalFor,
  deliveryAreaLabel,
  deliveryChargeFor,
  isDeliveryArea,
} from './deliveryQuote.ts'
import type { DeliveryArea, DeliveryCharges } from '../types/models.ts'

const charges: DeliveryCharges = {
  insideDhakaCharge: 60,
  outsideDhakaCharge: 120,
  freeShippingMinSubtotal: 1000,
  deliveryAreas: ['inside_dhaka', 'outside_dhaka'],
}

test('labels both delivery areas', () => {
  assert.equal(deliveryAreaLabel('inside_dhaka'), 'Inside Dhaka')
  assert.equal(deliveryAreaLabel('outside_dhaka'), 'Outside Dhaka')
})

test('guards delivery area ids coming from the API', () => {
  assert.equal(isDeliveryArea('inside_dhaka'), true)
  assert.equal(isDeliveryArea('outside_dhaka'), true)
  assert.equal(isDeliveryArea('mars'), false)
  assert.equal(isDeliveryArea(undefined), false)
})

test('charges the configured amount per area', () => {
  assert.equal(chargeForArea(charges, 'inside_dhaka'), 60)
  assert.equal(chargeForArea(charges, 'outside_dhaka'), 120)
})

test('reflects an admin change immediately', () => {
  const updated: DeliveryCharges = {
    ...charges,
    insideDhakaCharge: 75.5,
    outsideDhakaCharge: 150,
  }

  assert.equal(deliveryChargeFor(updated, 'inside_dhaka', 500), 75.5)
  assert.equal(deliveryChargeFor(updated, 'outside_dhaka', 500), 150)
})

test('delivery is free at or above the configured threshold', () => {
  assert.equal(deliveryChargeFor(charges, 'inside_dhaka', 999), 60)
  assert.equal(deliveryChargeFor(charges, 'inside_dhaka', 1000), 0)
  assert.equal(deliveryChargeFor(charges, 'outside_dhaka', 2500), 0)
})

test('a zero threshold means every order ships free', () => {
  const alwaysFree: DeliveryCharges = { ...charges, freeShippingMinSubtotal: 0 }

  assert.equal(deliveryChargeFor(alwaysFree, 'inside_dhaka', 500), 0)
  assert.equal(deliveryChargeFor(alwaysFree, 'outside_dhaka', 5000), 0)
})

test('total is subtotal plus delivery, minus discount', () => {
  assert.equal(checkoutTotalFor(charges, 'inside_dhaka', 500), 560)
  assert.equal(checkoutTotalFor(charges, 'outside_dhaka', 500), 620)
  assert.equal(checkoutTotalFor(charges, 'inside_dhaka', 500, 50), 510)
  assert.equal(checkoutTotalFor(charges, 'inside_dhaka', 1500, 100), 1400)
})

test('area totals follow the selected area', () => {
  const areas: DeliveryArea[] = ['inside_dhaka', 'outside_dhaka']
  const totals = areas.map((area) => checkoutTotalFor(charges, area, 500))

  assert.deepEqual(totals, [560, 620])
})