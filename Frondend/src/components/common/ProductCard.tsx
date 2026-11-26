import { memo } from 'react'
import { Link } from 'react-router-dom'
import { Product } from '../../types/models'
import { useFavoriteToggle } from '../../hooks/useFavoriteToggle'
import { formatCurrency } from '../../utils/format'
import { MaterialIcon } from '../ui/MaterialIcon'
import { SmartImage } from '../ui/SmartImage'

export const ProductCard = memo(function ProductCard({ product }: { product: Product }) {
  const { isFavorite, handleFavoriteToggle } = useFavoriteToggle()
  const favorite = isFavorite(product.id)

  return (
    <article className="perfume-card group relative bg-pure-white">
      <Link to={`/products/${product.slug}`} className="block">
        <div className="relative aspect-[3/4] overflow-hidden rounded-card bg-surface-container-low">
          <SmartImage
            alt={product.name}
            className="h-full w-full transition-opacity duration-300 group-hover:opacity-95"
            imgClassName="h-full w-full object-cover"
            src={product.imageUrl}
          />
        </div>
      </Link>
      <div className="space-y-1 pt-2.5 sm:space-y-1.5 sm:pt-3.5">
        <div className="flex items-start justify-between gap-2 sm:gap-3">
          <div className="min-w-0">
            <p className="truncate text-[11px] font-medium tracking-[0.02em] text-on-surface-variant sm:text-xs">{product.brand}</p>
            <h3 className="font-headline-md text-base leading-snug text-onyx-black sm:text-xl sm:leading-6">{product.name}</h3>
          </div>
          <button
            className={`-mr-1.5 -mt-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-control transition-colors ${favorite ? 'text-champagne-gold' : 'text-on-surface-variant hover:text-champagne-gold'}`}
            aria-label={favorite ? 'Remove from wishlist' : 'Add to wishlist'}
            onClick={(event) => {
              event.preventDefault()
              event.stopPropagation()
              handleFavoriteToggle(product)
            }}
            type="button"
          >
            <MaterialIcon name="favorite" fill={favorite} className="text-[20px]" />
          </button>
        </div>
        <p className="font-body-md text-xs text-stone-500 sm:text-sm">{product.concentration}</p>
        <p className="text-sm font-medium tracking-tight text-stone-900 tabular-nums sm:text-base">{formatCurrency(product.price)}</p>
      </div>
    </article>
  )
})
