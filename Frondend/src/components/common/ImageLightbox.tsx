import { useCallback, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { MaterialIcon } from '../ui/MaterialIcon'

interface ImageLightboxProps {
  images: string[]
  index: number
  alt: string
  onClose: () => void
  onIndexChange: (index: number) => void
}

/**
 * Full-screen image viewer rendered in place, so browsing the gallery never
 * navigates or reloads the page. Arrow keys and on-screen arrows page through
 * the same list the thumbnails use.
 */
export function ImageLightbox({ images, index, alt, onClose, onIndexChange }: ImageLightboxProps) {
  const total = images.length

  const goTo = useCallback(
    (nextIndex: number) => {
      if (total === 0) return
      onIndexChange((nextIndex + total) % total)
    },
    [onIndexChange, total],
  )

  const showPrevious = useCallback(() => goTo(index - 1), [goTo, index])
  const showNext = useCallback(() => goTo(index + 1), [goTo, index])

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        onClose()
        return
      }
      if (event.key === 'ArrowLeft') showPrevious()
      if (event.key === 'ArrowRight') showNext()
    }

    document.addEventListener('keydown', handleKeyDown)
    document.body.style.overflow = 'hidden'

    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      document.body.style.overflow = ''
    }
  }, [onClose, showNext, showPrevious])

  const currentImage = images[index]

  return createPortal(
    <div
      aria-label={`${alt} image viewer`}
      aria-modal="true"
      className="fixed inset-0 z-[60] flex flex-col bg-onyx-black/95 backdrop-blur-sm"
      role="dialog"
    >
      <button
        type="button"
        aria-label="Close image viewer"
        className="absolute inset-0 h-full w-full cursor-zoom-out"
        onClick={onClose}
      />

      <div className="relative flex min-h-0 flex-1 items-center justify-center px-14 py-16 sm:px-20">
        {currentImage ? (
          <img
            alt={`${alt} — image ${index + 1} of ${total}`}
            className="relative max-h-full max-w-full object-contain"
            decoding="async"
            draggable={false}
            src={currentImage}
          />
        ) : null}

        {total > 1 ? (
          <>
            <button
              type="button"
              aria-label="Previous image"
              className="absolute left-4 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-white/30 bg-white/10 text-pure-white transition hover:bg-white hover:text-onyx-black sm:left-8 sm:h-12 sm:w-12"
              onClick={showPrevious}
            >
              <MaterialIcon name="chevron_left" />
            </button>
            <button
              type="button"
              aria-label="Next image"
              className="absolute right-4 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-white/30 bg-white/10 text-pure-white transition hover:bg-white hover:text-onyx-black sm:right-8 sm:h-12 sm:w-12"
              onClick={showNext}
            >
              <MaterialIcon name="chevron_right" />
            </button>
          </>
        ) : null}
      </div>

      <div className="relative flex items-center justify-between gap-4 px-5 pb-6 pt-2 sm:px-8">
        <span className="font-label-sm text-label-sm uppercase tracking-[0.3em] text-white/70">
          {total > 0 ? `${index + 1} / ${total}` : ''}
        </span>
        <button
          type="button"
          aria-label="Close"
          className="flex h-10 w-10 items-center justify-center rounded-full border border-white/30 bg-white/10 text-pure-white transition hover:bg-white hover:text-onyx-black"
          onClick={onClose}
        >
          <MaterialIcon name="close" />
        </button>
      </div>
    </div>,
    document.body,
  )
}