/**
 * Image caching and status management tests, run with Node's built-in test runner:
 *
 *   npm test
 */

import assert from 'node:assert/strict'
import { test, beforeEach } from 'node:test'

import {
  clearMemoryCache,
  getCachedObjectUrl,
  getImageStatus,
  markImageError,
  markImageLoaded,
  preloadImage,
  resolveImageSource,
} from './imageCache.ts'

beforeEach(() => {
  clearMemoryCache()
})

test('initial status of any URL is idle', () => {
  assert.equal(getImageStatus('https://example.com/test1.jpg'), 'idle')
  assert.equal(getImageStatus(null), 'idle')
  assert.equal(getImageStatus(undefined), 'idle')
})

test('marking image loaded updates status', () => {
  const url = 'https://example.com/test-perfume.jpg'
  markImageLoaded(url)
  assert.equal(getImageStatus(url), 'loaded')
})

test('marking image error resets status for retry on remount', () => {
  const url = 'https://example.com/failed-image.jpg'
  markImageLoaded(url)
  assert.equal(getImageStatus(url), 'loaded')

  markImageError(url)
  assert.equal(getImageStatus(url), 'idle')
})

test('cached object URL returns null when not present', () => {
  assert.equal(getCachedObjectUrl('https://example.com/not-cached.jpg'), null)
  assert.equal(getCachedObjectUrl(null), null)
})

test('resolveImageSource returns null for empty or null URL', async () => {
  const result = await resolveImageSource(null)
  assert.equal(result, null)
})

test('data: and blob: URLs pass through directly and mark as loaded', async () => {
  const dataUrl = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='
  const result = await resolveImageSource(dataUrl)
  assert.equal(result, dataUrl)
  assert.equal(getImageStatus(dataUrl), 'loaded')
})

test('preloadImage returns false for null URL', async () => {
  const result = await preloadImage(null)
  assert.equal(result, false)
})

test('preloadImage returns true for already loaded URL', async () => {
  const url = 'https://example.com/already-loaded.jpg'
  markImageLoaded(url)
  const result = await preloadImage(url)
  assert.equal(result, true)
})

