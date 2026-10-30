/**
 * Session-level image cache.
 *
 * The browser's HTTP cache already avoids re-downloading media between page
 * loads when the response carries long-lived cache headers. This module adds
 * the missing piece for single-page navigation: a tiny in-memory map of which
 * URLs are already decoded, so a product image that was shown on the grid does
 * not flash its skeleton again when the same product opens in the detail page.
 *
 * It deliberately avoids the Cache API / service workers: those require a
 * secure context, and the deployment origin is plain HTTP on a LAN address.
 */

export type ImageStatus = 'idle' | 'loading' | 'loaded' | 'error'

const statuses = new Map<string, ImageStatus>()
const inFlight = new Map<string, Promise<boolean>>()

/** Maximum entries kept in the session map; media filenames are immutable. */
const MAX_ENTRIES = 400

function remember(url: string, status: ImageStatus) {
  // Refresh insertion order so the oldest entry is evicted first.
  statuses.delete(url)
  statuses.set(url, status)

  if (statuses.size > MAX_ENTRIES) {
    const oldest = statuses.keys().next().value
    if (oldest !== undefined) statuses.delete(oldest)
  }
}

export function getImageStatus(url?: string | null): ImageStatus {
  if (!url) return 'idle'
  return statuses.get(url) ?? 'idle'
}

export function markImageLoaded(url?: string | null) {
  if (!url) return
  remember(url, 'loaded')
}

export function markImageError(url?: string | null) {
  if (!url) return
  // Do not remember failures for the whole session: a transient network blip
  // should not leave a permanently broken thumbnail. The component still shows
  // its fallback for this mount, and a remount retries the request.
  statuses.delete(url)
}

/**
 * Warm the browser cache for a URL without attaching it to the DOM.
 *
 * Used for the few images where we can predict the next paint (the detail
 * page gallery, the next hero slide) instead of eagerly fetching every lazy
 * image on the page.
 */
export function preloadImage(
  url?: string | null,
  options: { priority?: 'high' | 'low' | 'auto' } = {},
): Promise<boolean> {
  if (!url) return Promise.resolve(false)

  const current = getImageStatus(url)
  if (current === 'loaded') return Promise.resolve(true)
  if (current === 'error') return Promise.resolve(false)

  const pending = inFlight.get(url)
  if (pending) return pending

  const promise = new Promise<boolean>((resolve) => {
    const image = new Image()
    image.decoding = 'async'
    image.fetchPriority = options.priority ?? 'auto'
    image.onload = () => {
      inFlight.delete(url)
      remember(url, 'loaded')
      resolve(true)
    }
    image.onerror = () => {
      inFlight.delete(url)
      // Transient failures are not cached; a later mount can retry.
      statuses.delete(url)
      resolve(false)
    }
    image.src = url
  })

  remember(url, 'loading')
  inFlight.set(url, promise)
  return promise
}

/** Preload a small batch in the background, one at a time. */
export function preloadImages(urls: Array<string | null | undefined>) {
  const queue = Array.from(new Set(urls.filter((url): url is string => Boolean(url))))
  if (queue.length === 0) return

  const run = () => {
    const next = queue.shift()
    if (!next) return
    void preloadImage(next, { priority: 'low' }).finally(run)
  }

  if (typeof window === 'undefined') return
  const requestIdle = (
    window as unknown as {
      requestIdleCallback?: (
        callback: () => void,
        options?: { timeout: number },
      ) => number
    }
  ).requestIdleCallback

  if (requestIdle) {
    requestIdle(run, { timeout: 2_000 })
  } else {
    window.setTimeout(run, 200)
  }
}
