import {
  useCallback,
  useRef,
  useState,
  type ImgHTMLAttributes,
  type ReactNode,
} from 'react'
import {
  getImageStatus,
  markImageError,
  markImageLoaded,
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

interface ImageState {
  src?: string | null
  status: ImageStatus
}

/**
 * `<img>` with a shimmer placeholder, lazy/eager loading and a session cache.
 *
 * The shimmer is drawn inside the image's own layout box, so it has exactly the
 * same dimensions as the final picture and cannot cause layout shift. Once a
 * URL has loaded anywhere in the session, remounting the same URL skips the
 * skeleton entirely.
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
  const [state, setState] = useState<ImageState>(() => ({
    src,
    status: getImageStatus(src),
  }))
  const imageRef = useRef<HTMLImageElement | null>(null)

  // Derive the status for the *current* src without a setState-in-effect. When
  // the parent swaps the source (for example the gallery), the session map is
  // consulted during render and stale loaded/error state is discarded.
  const status = state.src === src ? state.status : getImageStatus(src)

  // A cached image can finish loading before React attaches `onLoad`. The ref
  // callback sees `complete` immediately on mount, so reconcile there instead
  // of synchronising in an effect.
  const handleRef = useCallback(
    (node: HTMLImageElement | null) => {
      imageRef.current = node
      if (node?.complete && node.naturalWidth > 0 && src) {
        markImageLoaded(src)
        setState((previous) =>
          previous.src === src && previous.status === 'loaded'
            ? previous
            : { src, status: 'loaded' },
        )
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
    <span className={`siora-img-shell ${className}`} data-loaded={loaded ? 'true' : undefined}>
      {loaded ? null : <span aria-hidden="true" className="siora-img-skeleton" />}
      <img
        {...rest}
        ref={handleRef}
        alt={alt}
        className={`siora-img ${imgClassName}`}
        decoding="async"
        fetchPriority={rest.fetchPriority ?? (eager ? 'high' : 'auto')}
        loading={rest.loading ?? (eager ? 'eager' : 'lazy')}
        src={src}
        onError={() => {
          markImageError(src)
          setState({ src, status: 'error' })
          onError?.()
        }}
        onLoad={(event) => {
          markImageLoaded(src)
          setState({ src, status: 'loaded' })
          onLoad?.(event)
        }}
      />
    </span>
  )
}
