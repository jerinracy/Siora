import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ImgHTMLAttributes,
  type ReactNode,
} from 'react'
import {
  getCachedObjectUrl,
  getImageStatus,
  markImageError,
  markImageLoaded,
  resolveImageSource,
  type ImageStatus,
} from '../../utils/imageCache'
import { MaterialIcon } from './MaterialIcon'

export interface SmartImageProps
  extends Omit<
    ImgHTMLAttributes<HTMLImageElement>,
    'src' | 'alt' | 'className' | 'onError'
  > {
  src?: string | null
  alt: string
  /**
   * Classes for the layout box (size, radius, aspect ratio, transform).
   * The `<img>` itself gets `imgClassName`.
   */
  className?: string
  /** Classes for the `<img>`; defaults to a full-bleed cover image. */
  imgClassName?: string
  /** Above-the-fold images: eager loading + high fetch priority. */
  eager?: boolean
  /** Rendered when the source is missing or fails to decode. */
  fallback?: ReactNode
  onError?: () => void
}

/**
 * Enhanced `<img>` with:
 * 1. Persistent IndexedDB binary caching + in-memory fast object URL map.
 * 2. Viewport-based priority loading (Intersection Observer): visible images load first,
 *    off-screen images load as user scrolls.
 * 3. Zero Cumulative Layout Shift (CLS) with shimmering skeleton placeholder.
 */
export function SmartImage({
  src,
  alt,
  className = '',
  imgClassName = 'h-full w-full object-cover',
  eager = false,
  fallback,
  onError,
  onLoad,
  ...rest
}: SmartImageProps) {
  const shellRef = useRef<HTMLSpanElement | null>(null)
  const imageRef = useRef<HTMLImageElement | null>(null)

  // Initial cached object URL if available in memory
  const initialCachedUrl = getCachedObjectUrl(src)
  const initialStatus = getImageStatus(src)

  const isAlreadyLoaded = initialStatus === 'loaded' || Boolean(initialCachedUrl)
  const hasObserver = typeof window !== 'undefined' && typeof IntersectionObserver !== 'undefined'

  // Eager or already loaded images are visible immediately.
  // Others wait until scrolled close to the viewport.
  const [isInView, setIsInView] = useState<boolean>(() => eager || isAlreadyLoaded || !hasObserver)
  const [status, setStatus] = useState<ImageStatus>(() => initialStatus)
  const [resolvedSrc, setResolvedSrc] = useState<string | null>(() => initialCachedUrl || (isAlreadyLoaded ? src ?? null : null))

  // Observe viewport intersection for off-screen images
  useEffect(() => {
    if (isInView || !src || eager || !hasObserver) return

    const element = shellRef.current
    if (!element) return

    const observer = new IntersectionObserver(
      (entries) => {
        const [entry] = entries
        if (entry && (entry.isIntersecting || entry.intersectionRatio > 0)) {
          setIsInView(true)
          observer.disconnect()
        }
      },
      { rootMargin: '200px' }, // Start loading 200px before scrolling into view
    )

    observer.observe(element)
    return () => observer.disconnect()
  }, [isInView, src, eager, hasObserver])

  // Resolve source through persistent IndexedDB cache when in view
  useEffect(() => {
    if (!isInView || !src) return

    let isMounted = true

    // If we already have the resolved URL for this src, avoid re-fetching
    if (resolvedSrc && (resolvedSrc === src || resolvedSrc.startsWith('blob:') || resolvedSrc.startsWith('data:'))) {
      return
    }

    void resolveImageSource(src, { priority: eager ? 'high' : 'auto' })
      .then((url) => {
        if (!isMounted) return
        if (url) {
          setResolvedSrc(url)
        } else {
          setResolvedSrc(src)
        }
      })
      .catch(() => {
        if (!isMounted) return
        setResolvedSrc(src)
      })

    return () => {
      isMounted = false
    }
  }, [isInView, src, eager, resolvedSrc])

  // Reset state when src prop changes
  useEffect(() => {
    const cached = getCachedObjectUrl(src)
    const currentStatus = getImageStatus(src)
    const loaded = currentStatus === 'loaded' || Boolean(cached)

    setStatus(currentStatus)
    setResolvedSrc(cached || (loaded ? src ?? null : null))
    if (eager || loaded || !hasObserver) {
      setIsInView(true)
    } else {
      setIsInView(false)
    }
  }, [src, eager, hasObserver])

  // A cached or pre-decoded image might be complete immediately on mount
  const handleRef = useCallback(
    (node: HTMLImageElement | null) => {
      imageRef.current = node
      if (node?.complete && node.naturalWidth > 0 && src) {
        markImageLoaded(src)
        setStatus('loaded')
      }
    },
    [src],
  )

  if (!src) {
    return <>{fallback ?? null}</>
  }

  if (status === 'error') {
    return (
      <span
        aria-label={alt || undefined}
        className={`siora-img-shell siora-img-fallback ${className}`}
        role="img"
      >
        <span aria-hidden="true" className="contents">
          {fallback ?? <MaterialIcon name="image_not_supported" className="text-[18px]" />}
        </span>
      </span>
    )
  }

  const loaded = status === 'loaded'

  return (
    <span
      ref={shellRef}
      className={`siora-img-shell ${className}`}
      data-loaded={loaded ? 'true' : undefined}
    >
      {loaded ? null : <span aria-hidden="true" className="siora-img-skeleton" />}
      {resolvedSrc ? (
        <img
          {...rest}
          ref={handleRef}
          alt={alt}
          className={`siora-img ${imgClassName}`}
          decoding="async"
          fetchPriority={rest.fetchPriority ?? (eager ? 'high' : 'auto')}
          loading={rest.loading ?? (eager ? 'eager' : 'lazy')}
          src={resolvedSrc}
          onError={() => {
            markImageError(src)
            setStatus('error')
            onError?.()
          }}
          onLoad={(event) => {
            markImageLoaded(src)
            setStatus('loaded')
            onLoad?.(event)
          }}
        />
      ) : null}
    </span>
  )
}
