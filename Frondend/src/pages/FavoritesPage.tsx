import { Link, useNavigate } from 'react-router-dom'
import { ProductCard } from '../components/common/ProductCard'
import { useAuth } from '../context/AuthContext'
import { useFavorites } from '../context/FavoritesContext'
import { FAVORITES_PAGE_AUTH_MESSAGE } from '../hooks/useFavoriteToggle'
import { Button } from '../components/ui/Button'

export function FavoritesPage() {
  const { items } = useFavorites()
  const { isAuthenticated } = useAuth()
  const navigate = useNavigate()

  if (!isAuthenticated) {
    return (
      <main className="mx-auto max-w-container-max px-margin-mobile pb-section-gap pt-4 md:px-margin-desktop md:pt-6">
        <section className="mb-stack-lg">
          <nav className="mb-4 flex" aria-label="Breadcrumb">
            <ol className="flex items-center space-x-2">
              <li className="font-label-sm text-label-sm uppercase tracking-widest text-on-surface-variant">Home</li>
              <li className="font-label-sm text-label-sm text-on-surface-variant">/</li>
              <li className="font-label-sm text-label-sm font-semibold uppercase tracking-widest text-onyx-black">Favorites</li>
            </ol>
          </nav>
          <div className="flex flex-col gap-4 border-b border-outline-variant/30 pb-stack-md md:flex-row md:items-baseline md:justify-between">
            <div className="flex items-baseline space-x-4">
              <h1 className="font-headline-lg text-headline-lg">Your Favorites</h1>
            </div>
          </div>
        </section>

        <div className="rounded-[28px] border border-dashed border-stone-300 bg-white p-10 text-center">
          <p className="text-xl font-medium text-stone-900">Log in to see your favorites</p>
          <p className="mt-2 text-sm text-stone-500">Favorites are saved to your Siora account on every device.</p>
          <Button
            className="mt-6"
            onClick={() => navigate('/login', { state: { from: '/favorites', notice: FAVORITES_PAGE_AUTH_MESSAGE } })}
          >
            Log In
          </Button>
        </div>
      </main>
    )
  }

  return (
    <main className="mx-auto max-w-container-max px-margin-mobile pb-section-gap pt-4 md:px-margin-desktop md:pt-6">
      <section className="mb-stack-lg">
        <nav className="mb-4 flex" aria-label="Breadcrumb">
          <ol className="flex items-center space-x-2">
            <li className="font-label-sm text-label-sm uppercase tracking-widest text-on-surface-variant">Home</li>
            <li className="font-label-sm text-label-sm text-on-surface-variant">/</li>
            <li className="font-label-sm text-label-sm font-semibold uppercase tracking-widest text-onyx-black">Favorites</li>
          </ol>
        </nav>
        <div className="flex flex-col gap-4 border-b border-outline-variant/30 pb-stack-md md:flex-row md:items-baseline md:justify-between">
          <div className="flex items-baseline space-x-4">
            <h1 className="font-headline-lg text-headline-lg">Your Favorites</h1>
            <span className="font-body-md text-body-md italic text-on-surface-variant">{items.length} Saved</span>
          </div>
        </div>
      </section>

      {items.length === 0 ? (
        <div className="rounded-[28px] border border-dashed border-stone-300 bg-white p-10 text-center">
          <p className="text-xl font-medium text-stone-900">No favorite products yet</p>
          <p className="mt-2 text-sm text-stone-500">Save fragrances you love to see them here.</p>
          <Link to="/products" className="mt-6 inline-block rounded-full border border-stone-300 px-5 py-2 text-sm font-medium text-stone-800 transition hover:border-champagne-gold hover:text-champagne-gold">
            Browse Collection
          </Link>
        </div>
      ) : (
        <section className="grid gap-gutter sm:grid-cols-2 xl:grid-cols-3">
          {items.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </section>
      )}
    </main>
  )
}