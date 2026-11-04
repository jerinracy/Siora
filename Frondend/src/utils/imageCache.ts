/**
 * Persistent image cache and loader.
 *
 * Combines a fast in-memory session map with an asynchronous IndexedDB binary
 * storage engine (60MB LRU limit).
 *
 * 1. Persistent Storage (IndexedDB):
 *    Stores image Blobs locally on disk. On repeat visits, images resolve
 *    instantly from device storage as local object URLs with zero network roundtrips.
 *
 * 2. In-Memory Session Map:
 *    Avoids flashing skeletons on in-app client route transitions for images
 *    already decoded in the current session.
 *
 * 3. Priority & Network Deduplication:
 *    Simultaneous requests for the same image URL share a single in-flight Promise.
 *
 * 4. Automatic LRU Pruning:
 *    When stored media exceeds the quota threshold, the oldest entries are
 *    evicted automatically.
 */

export type ImageStatus = 'idle' | 'loading' | 'loaded' | 'error'

export interface CachedImageRecord {
  url: string
  blob: Blob
  size: number
  timestamp: number
}

const DB_NAME = 'siora_image_cache'
const DB_VERSION = 1
const STORE_NAME = 'images'

/** Maximum disk quota in bytes (~60 MB). */
export const MAX_CACHE_SIZE_BYTES = 60 * 1024 * 1024
/** Target size in bytes after LRU pruning (~45 MB). */
export const TARGET_CACHE_SIZE_BYTES = 45 * 1024 * 1024
/** Maximum in-memory entries kept for decoded status. */
const MAX_MEMORY_ENTRIES = 400

const statuses = new Map<string, ImageStatus>()
const objectUrls = new Map<string, string>()
const inFlight = new Map<string, Promise<string | null>>()

let dbInstance: IDBDatabase | null = null
let dbOpenPromise: Promise<IDBDatabase | null> | null = null

function hasIndexedDb(): boolean {
  return typeof window !== 'undefined' && typeof indexedDB !== 'undefined'
}

/**
 * Open or initialize the IndexedDB cache store safely.
 */
export function openImageDatabase(): Promise<IDBDatabase | null> {
  if (!hasIndexedDb()) return Promise.resolve(null)
  if (dbInstance) return Promise.resolve(dbInstance)
  if (dbOpenPromise) return dbOpenPromise

  dbOpenPromise = new Promise((resolve) => {
    try {
      const request = indexedDB.open(DB_NAME, DB_VERSION)

      request.onupgradeneeded = (event) => {
        const db = (event.target as IDBOpenDBRequest).result
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          const store = db.createObjectStore(STORE_NAME, { keyPath: 'url' })
          store.createIndex('timestamp', 'timestamp', { unique: false })
          store.createIndex('size', 'size', { unique: false })
        }
      }

      request.onsuccess = () => {
        dbInstance = request.result
        dbInstance.onversionchange = () => {
          dbInstance?.close()
          dbInstance = null
        }
        resolve(dbInstance)
      }

      request.onerror = () => {
        resolve(null)
      }
    } catch {
      resolve(null)
    }
  })

  return dbOpenPromise
}

function rememberStatus(url: string, status: ImageStatus) {
  statuses.delete(url)
  statuses.set(url, status)

  if (statuses.size > MAX_MEMORY_ENTRIES) {
    const oldest = statuses.keys().next().value
    if (oldest !== undefined) statuses.delete(oldest)
  }
}

function rememberObjectUrl(url: string, objectUrl: string) {
  if (objectUrls.has(url)) {
    const previous = objectUrls.get(url)
    if (previous && previous !== objectUrl && previous.startsWith('blob:')) {
      try {
        URL.revokeObjectURL(previous)
      } catch {
        // ignore
      }
    }
  }

  objectUrls.delete(url)
  objectUrls.set(url, objectUrl)

  if (objectUrls.size > MAX_MEMORY_ENTRIES) {
    const oldestKey = objectUrls.keys().next().value
    if (oldestKey !== undefined) {
      const oldestUrl = objectUrls.get(oldestKey)
      if (oldestUrl && oldestUrl.startsWith('blob:')) {
        try {
          URL.revokeObjectURL(oldestUrl)
        } catch {
          // ignore
        }
      }
      objectUrls.delete(oldestKey)
    }
  }
}

export function getImageStatus(url?: string | null): ImageStatus {
  if (!url) return 'idle'
  return statuses.get(url) ?? 'idle'
}

export function markImageLoaded(url?: string | null) {
  if (!url) return
  rememberStatus(url, 'loaded')
}

export function markImageError(url?: string | null) {
  if (!url) return
  statuses.delete(url)
}

/** Synchronous check for an already-created in-memory Object URL. */
export function getCachedObjectUrl(url?: string | null): string | null {
  if (!url) return null
  return objectUrls.get(url) ?? null
}

/**
 * Retrieve cached image record from IndexedDB.
 */
function getRecordFromDb(db: IDBDatabase, url: string): Promise<CachedImageRecord | null> {
  return new Promise((resolve) => {
    try {
      const transaction = db.transaction(STORE_NAME, 'readonly')
      const store = transaction.objectStore(STORE_NAME)
      const request = store.get(url)

      request.onsuccess = () => {
        resolve(request.result as CachedImageRecord | null)
      }
      request.onerror = () => {
        resolve(null)
      }
    } catch {
      resolve(null)
    }
  })
}

/**
 * Save an image Blob to IndexedDB and trigger background LRU pruning if needed.
 */
function saveRecordToDb(db: IDBDatabase, record: CachedImageRecord): Promise<void> {
  return new Promise((resolve) => {
    try {
      const transaction = db.transaction(STORE_NAME, 'readwrite')
      const store = transaction.objectStore(STORE_NAME)
      const request = store.put(record)

      request.onsuccess = () => {
        resolve()
        // Run pruning in idle time
        schedulePrune()
      }
      request.onerror = () => {
        resolve()
      }
    } catch {
      resolve()
    }
  })
}

/** Update timestamp on cache hit so frequently viewed images stay cached. */
function touchRecordTimestamp(db: IDBDatabase, url: string): void {
  try {
    const transaction = db.transaction(STORE_NAME, 'readwrite')
    const store = transaction.objectStore(STORE_NAME)
    const getRequest = store.get(url)

    getRequest.onsuccess = () => {
      const record = getRequest.result as CachedImageRecord | undefined
      if (record) {
        record.timestamp = Date.now()
        store.put(record)
      }
    }
  } catch {
    // Non-critical; ignore touch failure
  }
}

/**
 * Prune old images if total storage exceeds MAX_CACHE_SIZE_BYTES.
 */
export async function pruneStorageIfNeeded(): Promise<void> {
  const db = await openImageDatabase()
  if (!db) return

  return new Promise((resolve) => {
    try {
      const transaction = db.transaction(STORE_NAME, 'readwrite')
      const store = transaction.objectStore(STORE_NAME)
      const index = store.index('timestamp')
      const openCursorRequest = index.openCursor()

      let totalSize = 0
      const entries: Array<{ url: string; size: number }> = []

      openCursorRequest.onsuccess = (event) => {
        const cursor = (event.target as IDBRequest<IDBCursorWithValue>).result
        if (cursor) {
          const record = cursor.value as CachedImageRecord
          const size = record.size || 0
          totalSize += size
          entries.push({ url: record.url, size })
          cursor.continue()
        } else {
          // If total size exceeds max, delete from oldest until under target
          if (totalSize > MAX_CACHE_SIZE_BYTES) {
            let currentSize = totalSize
            for (const entry of entries) {
              if (currentSize <= TARGET_CACHE_SIZE_BYTES) break
              store.delete(entry.url)
              currentSize -= entry.size
            }
          }
          resolve()
        }
      }

      openCursorRequest.onerror = () => resolve()
    } catch {
      resolve()
    }
  })
}

function schedulePrune() {
  if (typeof window === 'undefined') return

  const runner = () => {
    void pruneStorageIfNeeded()
  }

  const idleCallback = (
    window as unknown as {
      requestIdleCallback?: (callback: () => void, options?: { timeout: number }) => number
    }
  ).requestIdleCallback

  if (idleCallback) {
    idleCallback(runner, { timeout: 5_000 })
  } else {
    window.setTimeout(runner, 1_000)
  }
}

/**
 * Resolve an image source with local persistent cache support.
 *
 * 1. Checks memory cache (Object URL).
 * 2. Checks IndexedDB local storage.
 * 3. If miss, fetches from network with requested priority, stores Blob to IndexedDB,
 *    and returns an Object URL.
 * 4. In case of network/CORS error, falls back to the original URL so the native
 *    `<img>` element can attempt standard HTTP cache loading.
 */
export async function resolveImageSource(
  url?: string | null,
  options: { priority?: 'high' | 'low' | 'auto' } = {},
): Promise<string | null> {
  if (!url) return null

  // 1. In-memory object URL hit
  const cachedObjectUrl = objectUrls.get(url)
  if (cachedObjectUrl) {
    rememberStatus(url, 'loaded')
    return cachedObjectUrl
  }

  // Pass data: and blob: URLs directly
  if (url.startsWith('data:') || url.startsWith('blob:')) {
    rememberStatus(url, 'loaded')
    return url
  }

  // Deduplicate concurrent requests for the exact same URL
  const inFlightPromise = inFlight.get(url)
  if (inFlightPromise) return inFlightPromise

  const fetchPromise = (async () => {
    try {
      rememberStatus(url, 'loading')

      // 2. Check IndexedDB persistent store
      const db = await openImageDatabase()
      if (db) {
        const record = await getRecordFromDb(db, url)
        if (record && record.blob) {
          const objectUrl = URL.createObjectURL(record.blob)
          rememberObjectUrl(url, objectUrl)
          rememberStatus(url, 'loaded')
          touchRecordTimestamp(db, url)
          return objectUrl
        }
      }

      // 3. Fetch from network
      const fetchInit: RequestInit = {}
      if (options.priority) {
        // Priority hint supported in modern browsers
        ;(fetchInit as Record<string, unknown>).priority = options.priority
      }

      const response = await fetch(url, fetchInit)
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`)
      }

      const blob = await response.blob()

      let resultUrl = url
      if (typeof URL !== 'undefined' && URL.createObjectURL) {
        const objectUrl = URL.createObjectURL(blob)
        rememberObjectUrl(url, objectUrl)
        resultUrl = objectUrl
      }

      rememberStatus(url, 'loaded')

      // Store in IndexedDB asynchronously
      if (db) {
        saveRecordToDb(db, {
          url,
          blob,
          size: blob.size,
          timestamp: Date.now(),
        }).catch(() => {})
      }

      return resultUrl
    } catch {
      // Graceful fallback to original URL on network/CORS error
      return url
    } finally {
      inFlight.delete(url)
    }
  })()

  inFlight.set(url, fetchPromise)
  return fetchPromise
}

/**
 * Warm the cache for a URL without attaching it to the DOM.
 */
export async function preloadImage(
  url?: string | null,
  options: { priority?: 'high' | 'low' | 'auto' } = {},
): Promise<boolean> {
  if (!url) return false

  const current = getImageStatus(url)
  if (current === 'loaded') return true
  if (current === 'error') return false

  try {
    const result = await resolveImageSource(url, options)
    return Boolean(result)
  } catch {
    return false
  }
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
      requestIdleCallback?: (callback: () => void, options?: { timeout: number }) => number
    }
  ).requestIdleCallback

  if (requestIdle) {
    requestIdle(run, { timeout: 2_000 })
  } else {
    window.setTimeout(run, 200)
  }
}

/** Clear all in-memory cache and object URLs (useful for testing or cache reset). */
export function clearMemoryCache(): void {
  for (const objUrl of objectUrls.values()) {
    if (objUrl.startsWith('blob:')) {
      try {
        URL.revokeObjectURL(objUrl)
      } catch {
        // ignore
      }
    }
  }
  statuses.clear()
  objectUrls.clear()
  inFlight.clear()
}
