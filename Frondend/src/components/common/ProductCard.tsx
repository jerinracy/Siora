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
        <div className="relative aspect-[3/4] overflow-hidden bg-surface-container-low">
          <SmartImage
            alt={product.name}
            className="h-full w-full transition-transform duration-700 group-hover:scale-105"
            imgClassName="h-full w-full object-cover"
            src={product.imageUrl}
          />
        </div>
      </Link>
      <div className="space-y-2 pt-4">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="font-label-sm text-label-sm uppercase tracking-widest text-on-surface-variant">{product.brand}</p>
            <h3 className="font-headline-md text-[22px] leading-7 text-onyx-black">{product.name}</h3>
          </div>
          <button
            className={`transition-colors ${favorite ? 'text-champagne-gold' : 'text-on-surface-variant hover:text-champagne-gold'}`}
            aria-label={favorite ? 'Remove from wishlist' : 'Add to wishlist'}
            onClick={(event) => {
              event.preventDefault()
              event.stopPropagation()
              handleFavoriteToggle(product)
            }}
            type="button"
          >
            <MaterialIcon name="favorite" fill={favorite} />
          </button>
        </div>
        <p className="font-body-md text-body-md text-on-surface-variant">{product.concentration}</p>
        <p className="text-base font-medium tracking-[0.02em] text-stone-900">{formatCurrency(product.price)}</p>
      </div>
    </article>
  )
})
