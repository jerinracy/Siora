import { useState } from 'react'
import { Link } from 'react-router-dom'
import { StateView } from '../components/common/StateView'
import { Skeleton } from '../components/ui/Skeleton'
import { SmartImage } from '../components/ui/SmartImage'
import { useApiQuery } from '../hooks/useApiQuery'
import { BrandService } from '../api/services/BrandService'
import { resolveMediaUrl } from '../api/utils/mediaUrl'

export function BrandsPage() {
  const [failedLogos, setFailedLogos] = useState<Record<string, boolean>>({})
  const brandsQuery = useApiQuery({
    queryKey: ['brands'],
    queryFn: () => BrandService.getAll(),
  })

  if (brandsQuery.isLoading) {
    return (
      <main aria-busy="true" className="mx-auto max-w-6xl px-4 pb-16 pt-4 md:px-6 lg:px-8">
        <div className="mb-8 border-b border-stone-200 pb-6">
          <Skeleton className="mb-3 h-3 w-28" />
          <Skeleton className="h-9 w-52" />
        </div>
        <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 8 }).map((_, index) => (
            <div key={index} className="rounded-card border border-stone-200 bg-white p-5">
              <Skeleton className="mb-5 h-20 w-20 rounded-xl" />
              <Skeleton className="mb-3 h-6 w-2/3" />
              <Skeleton className="mb-2 h-3 w-full" />
              <Skeleton className="h-3 w-4/5" />
            </div>
          ))}
        </div>
      </main>
    )
  }

  if (brandsQuery.isError) {
    return (
      <main className="mx-auto max-w-6xl px-4 pb-16 pt-4 md:px-6 lg:px-8">
        <StateView
          title="Could not load brands"
          description="Unable to load brand catalog from the API."
          actionLabel="Retry"
          onAction={() => void brandsQuery.refetch()}
          icon="error"
        />
      </main>
    )
  }

  const brands = brandsQuery.data ?? []

  return (
    <main className="mx-auto max-w-6xl px-4 pb-16 pt-4 md:px-6 lg:px-8">
      <div className="mb-8 border-b border-stone-200 pb-6">
        <p className="mb-2 text-xs font-medium uppercase tracking-[0.2em] text-stone-500">Curated labels</p>
        <h1 className="text-3xl font-semibold tracking-tight text-stone-900 md:text-4xl">Our Brands</h1>
      </div>

      <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-4">
        {brands.map((brand) => {
          const logoUrl = brand.logoUrl && !failedLogos[String(brand.id)] ? resolveMediaUrl(brand.logoUrl) : ''

          return (
            <Link
              key={brand.id}
              to={brand.route}
              className="group rounded-card border border-stone-200 bg-white p-5 shadow-xs transition-colors duration-150 hover:border-stone-300 hover:bg-stone-50/40"
            >
              <div className="mb-4 flex h-16 w-16 items-center justify-center overflow-hidden rounded-xl border border-stone-200 bg-stone-100 p-2 text-lg font-medium text-stone-800">
                {logoUrl ? (
                  <SmartImage
                    alt={brand.name}
                    className="flex h-full w-full items-center justify-center"
                    imgClassName="max-h-full max-w-full object-contain"
                    onError={() =>
                      setFailedLogos((current) => ({ ...current, [String(brand.id)]: true }))
                    }
                    src={logoUrl}
                  />
                ) : (
                  <span>{brand.initials}</span>
                )}
              </div>

              <div className="mb-2 flex items-center justify-between gap-3">
                <h2 className="text-lg font-medium text-stone-900">{brand.name}</h2>
                <span className="text-sm text-stone-400 transition-opacity duration-150 group-hover:text-stone-700">→</span>
              </div>

              <p className="text-sm leading-relaxed text-stone-600">{brand.description}</p>
            </Link>
          )
        })}
      </div>
    </main>
  )
}
