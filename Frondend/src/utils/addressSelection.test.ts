/**
 * Checkout address-selection tests, run with Node's built-in test runner:
 *
 *   node --test --experimental-strip-types src/utils/addressSelection.test.ts
 *
 * The rule under test is "only choose for the customer when it is unambiguous".
 */

import assert from 'node:assert/strict'
import { test } from 'node:test'

import { resolveSelectedAddress } from './addressSelection.ts'
import type { SavedAddress } from '../types/models.ts'

function makeAddress(
  id: number,
  overrides: Partial<SavedAddress> = {},
): SavedAddress {
  return {
    id,
    fullName: `Recipient ${id}`,
    phone: '01700000000',
    addressLine: 'House 1, Road 1',
    city: 'Dhaka',
    postalCode: '1205',
    deliveryArea: 'inside_dhaka' as SavedAddress['deliveryArea'],
    isDefault: false,
    ...overrides,
  }
}

test('an empty address book selects nothing', () => {
  assert.equal(resolveSelectedAddress([], null), null)
})

test('a single address is selected automatically', () => {
  const only = makeAddress(1)
  assert.equal(resolveSelectedAddress([only], null), only)
})

test('the default address wins when several are saved', () => {
  const first = makeAddress(1)
  const preferred = makeAddress(2, { isDefault: true })

  assert.equal(resolveSelectedAddress([first, preferred], null), preferred)
})

test('several addresses without a default force a choice', () => {
  const first = makeAddress(1)
  const second = makeAddress(2)

  assert.equal(resolveSelectedAddress([first, second], null), null)
})

test('an explicit choice always wins over the default', () => {
  const first = makeAddress(1)
  const preferred = makeAddress(2, { isDefault: true })

  assert.equal(resolveSelectedAddress([first, preferred], 1), first)
  assert.equal(resolveSelectedAddress([first, preferred], '1'), first)
})

test('a choice that no longer exists falls back to the default', () => {
  const preferred = makeAddress(2, { isDefault: true })

  assert.equal(resolveSelectedAddress([makeAddress(1), preferred], 99), preferred)
})