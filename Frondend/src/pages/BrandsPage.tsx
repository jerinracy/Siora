import { Link } from 'react-router-dom'
import { StateView } from '../components/common/StateView'
import { Skeleton } from '../components/ui/Skeleton'
import { useApiQuery } from '../hooks/useApiQuery'
import { BrandService } from '../api/services/BrandService'

export function BrandsPage() {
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
            <div key={index} className="rounded-[28px] border border-stone-200 bg-white p-5">
              <Skeleton className="mb-5 h-20 w-20 rounded-2xl" />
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
        {brands.map((brand) => (
          <Link
            key={brand.name}
            to={brand.route}
            className="group rounded-[28px] border border-stone-200 bg-white p-5 shadow-[0_10px_24px_rgba(17,17,17,0.03)] transition-all duration-300 hover:-translate-y-1 hover:border-stone-300 hover:shadow-[0_18px_35px_rgba(17,17,17,0.06)]"
          >
            <div className={`mb-5 flex h-20 w-20 items-center justify-center rounded-2xl bg-gradient-to-br ${brand.accent} text-xl font-semibold tracking-[0.14em] text-white`}>
              {brand.initials}
            </div>

            <div className="mb-3 flex items-center justify-between gap-3">
              <h2 className="text-xl font-semibold text-stone-900">{brand.name}</h2>
              <span className="text-sm text-stone-400 transition-transform duration-300 group-hover:translate-x-1">→</span>
            </div>

            <p className="text-sm leading-6 text-stone-600">{brand.description}</p>
          </Link>
        ))}
      </div>
    </main>
  )
}
