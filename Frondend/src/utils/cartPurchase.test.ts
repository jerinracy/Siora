/**
 * Buy Now sequencing tests, run with Node's built-in test runner:
 *
 *   node --test --experimental-strip-types src/utils/cartPurchase.test.ts
 *
 * No test framework is installed in this project, so these cover the pure
 * decision logic the Buy Now button depends on (validate, then add, then
 * navigate - never navigate first, never navigate on failure).
 */

import assert from 'node:assert/strict'
import { test } from 'node:test'

import {
  addToCartThenNavigate,
  extractCartError,
  validatePurchaseSelection,
} from './cartPurchase.ts'

// ---------- validation ----------

test('accepts an in-stock selection', () => {
  assert.equal(validatePurchaseSelection({ isActive: true, stock: 5 }, 1), null)
  assert.equal(validatePurchaseSelection({ isActive: true, stock: 5 }, 5), null)
})

test('rejects an inactive product', () => {
  assert.equal(
    validatePurchaseSelection({ isActive: false, stock: 10 }, 1),
    'This fragrance is no longer available.',
  )
})

test('rejects an out-of-stock product', () => {
  assert.equal(
    validatePurchaseSelection({ isActive: true, stock: 0 }, 1),
    'This fragrance is currently out of stock.',
  )
})

test('rejects a quantity above the available stock', () => {
  assert.equal(
    validatePurchaseSelection({ isActive: true, stock: 3 }, 4),
    'Only 3 units available.',
  )
  assert.equal(
    validatePurchaseSelection({ isActive: true, stock: 1 }, 2),
    'Only 1 unit available.',
  )
})

// ---------- error extraction ----------

test('surfaces the backend validation message', () => {
  const error = { response: { data: { detail: 'Only 3 available in stock' } } }
  assert.equal(extractCartError(error, 'fallback'), 'Only 3 available in stock')
})

test('falls back when the backend gave no message', () => {
  assert.equal(extractCartError(new Error('Network Error'), 'fallback'), 'Network Error')
  assert.equal(extractCartError({}, 'fallback'), 'fallback')
})

// ---------- Buy Now sequencing ----------

interface FakeCart {
  items: Array<{ productId: number }>
}

const cartWith = (productId: number): FakeCart => ({ items: [{ productId }] })

function harness(add: () => Promise<FakeCart>) {
  const events: string[] = []
  const errors: string[] = []

  return {
    events,
    errors,
    run: () =>
      addToCartThenNavigate<FakeCart>({
        add: async () => {
          events.push('add:start')
          const cart = await add()
          events.push('add:done')
          return cart
        },
        contains: (cart) => {
          events.push('verify')
          return cart.items.some((item) => item.productId === 42)
        },
        navigate: () => events.push('navigate'),
        onError: (message) => {
          errors.push(message)
          events.push('error')
        },
        fallbackMessage: 'Could not start checkout. Please try again.',
      }),
  }
}

test('navigates only after the cart write completed', async () => {
  const { events, run } = harness(async () => cartWith(42))
  await run()

  assert.deepEqual(events, ['add:start', 'add:done', 'verify', 'navigate'])
  assert.ok(events.indexOf('navigate') > events.indexOf('add:done'))
})

test('does not navigate when the cart write fails', async () => {
  const { events, errors, run } = harness(async () => {
    throw { response: { data: { detail: 'Only 1 available in stock' } } }
  })
  await run()

  assert.deepEqual(events, ['add:start', 'error'])
  assert.deepEqual(errors, ['Only 1 available in stock'])
})

test('does not navigate when the returned cart is missing the product', async () => {
  const { events, errors, run } = harness(async () => cartWith(7))
  await run()

  assert.deepEqual(events, ['add:start', 'add:done', 'verify', 'error'])
  assert.deepEqual(errors, ['Could not start checkout. Please try again.'])
})

test('a failed attempt leaves no pending navigation to replay', async () => {
  const { events, run } = harness(async () => cartWith(7))
  await run()

  assert.equal(events.filter((event) => event === 'navigate').length, 0)
})
