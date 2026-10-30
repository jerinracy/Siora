import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { resolveMediaUrl } from '../../api/utils/mediaUrl'
import { SmartImage } from '../ui/SmartImage'
import type { Brand } from '../../types/models'

/**
 * Featured brands are a curated strip, so the marquee renders a bounded slice of
 * the catalog and sends visitors to the full brands page for the rest.
 */
const MAX_BRANDS = 16

interface BrandLogoMarqueeProps {
  brands: Brand[]
}

function BrandTile({
  brand,
  failed,
  onError,
}: {
  brand: Brand
  failed: boolean
  onError: () => void
}) {
  const logoUrl = brand.logoUrl && !failed ? resolveMediaUrl(brand.logoUrl) : ''

  return (
    <div className="flex h-20 w-32 shrink-0 items-center justify-center bg-[#f4f4f4] p-4 sm:h-28 sm:w-44 sm:p-6">
      {logoUrl ? (
        <SmartImage
          alt={brand.name}
          className="flex h-full w-full items-center justify-center"
          imgClassName="max-h-full max-w-full object-contain"
          onError={onError}
          src={logoUrl}
        />
      ) : (
        <span className="line-clamp-2 text-center font-label-sm text-label-sm uppercase tracking-[0.18em] text-onyx-black/70">
          {brand.name}
        </span>
      )}
    </div>
  )
}

/**
 * Single-row, continuously right-to-left logo carousel.
 *
 * The track holds several identical copies of the brand list and slides exactly
 * one copy-width to the left, so the wrap is invisible. Only the first copy is
 * exposed to assistive tech; the duplicates are `aria-hidden`.
 */
export function BrandLogoMarquee({ brands }: BrandLogoMarqueeProps) {
  const viewportRef = useRef<HTMLDivElement>(null)
  const copyRef = useRef<HTMLDivElement>(null)
  const [repeats, setRepeats] = useState(2)
  const [failedLogos, setFailedLogos] = useState<Record<string, boolean>>({})

  const items = useMemo(
    () => brands.filter((brand) => brand.name).slice(0, MAX_BRANDS),
    [brands],
  )

  useEffect(() => {
    const viewport = viewportRef.current
    const copy = copyRef.current
    if (!viewport || !copy || items.length === 0) return

    const measure = () => {
      const copyWidth = copy.getBoundingClientRect().width
      if (!copyWidth) return
      const needed = Math.ceil(viewport.getBoundingClientRect().width / copyWidth) + 1
      setRepeats(Math.max(2, needed))
    }

    measure()

    const observer = new ResizeObserver(measure)
    observer.observe(viewport)
    observer.observe(copy)
    return () => observer.disconnect()
  }, [items.length])

  if (items.length === 0) {
    return null
  }

  const trackStyle = {
    '--marquee-shift': `calc(-100% / ${repeats})`,
  } as CSSProperties

  return (
    <div
      aria-label="Featured brands"
      className="siora-brand-marquee relative overflow-hidden"
      ref={viewportRef}
      role="region"
    >
      <div
        className="siora-brand-marquee-track flex w-max items-center"
        style={trackStyle}
      >
        {Array.from({ length: repeats }).map((_, groupIndex) => (
          <div
            aria-hidden={groupIndex > 0 ? 'true' : undefined}
            className="flex shrink-0 items-center gap-4 px-2 first:pl-0 sm:gap-6"
            key={groupIndex}
            ref={groupIndex === 0 ? copyRef : undefined}
          >
            {items.map((brand) => (
              <BrandTile
                brand={brand}
                failed={Boolean(failedLogos[String(brand.id)])}
                key={brand.id}
                onError={() =>
                  setFailedLogos((current) => ({ ...current, [String(brand.id)]: true }))
                }
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  )
}