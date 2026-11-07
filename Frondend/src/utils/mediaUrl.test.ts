import test from 'node:test'
import assert from 'node:assert/strict'
import { resolveMediaUrl } from '../api/utils/mediaUrl.ts'

test('resolveMediaUrl returns empty string for null, undefined, or empty path', () => {
  assert.equal(resolveMediaUrl(null), '')
  assert.equal(resolveMediaUrl(undefined), '')
  assert.equal(resolveMediaUrl(''), '')
})

test('resolveMediaUrl preserves data: and blob: URLs untouched', () => {
  const dataUrl = 'data:image/png;base64,iVBORw0KGgo='
  const blobUrl = 'blob:http://localhost:5173/uuid-1234'
  assert.equal(resolveMediaUrl(dataUrl), dataUrl)
  assert.equal(resolveMediaUrl(blobUrl), blobUrl)
})

test('resolveMediaUrl prefixes relative media paths with base url', () => {
  const result = resolveMediaUrl('/media/products/item.webp')
  assert.ok(result.endsWith('/media/products/item.webp'))
})

test('resolveMediaUrl strips legacy localhost:8000 origin from stored media paths', () => {
  const legacyUrl = 'http://localhost:8000/media/products/item.webp'
  const result = resolveMediaUrl(legacyUrl)
  assert.ok(result.endsWith('/media/products/item.webp'))
  assert.ok(!result.includes('/media/http'))
})

test('resolveMediaUrl strips protocol-relative or custom domain origins from media paths', () => {
  const customDomainUrl = 'https://siora.store/media/brands/logo.png'
  const result = resolveMediaUrl(customDomainUrl)
  assert.ok(result.endsWith('/media/brands/logo.png'))
})

test('resolveMediaUrl preserves external third-party URLs untouched', () => {
  const externalUrl = 'https://images.unsplash.com/photo-123456789'
  assert.equal(resolveMediaUrl(externalUrl), externalUrl)
})
