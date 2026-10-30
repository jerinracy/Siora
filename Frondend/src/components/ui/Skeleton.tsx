/**
 * Shared loading placeholders.
 *
 * Every skeleton mirrors the real layout's box model, so swapping placeholder
 * for content does not move the page. The shimmer itself is defined in
 * `styles/index.css` and honours `prefers-reduced-motion`.
 */

export function Skeleton({ className = '' }: { className?: string }) {
  return <span aria-hidden="true" className={`siora-skeleton ${className}`} />
}

export function ProductCardSkeleton() {
  return (
    <div>
      <Skeleton className="aspect-[3/4] w-full" />
      <div className="space-y-2.5 pt-4">
        <Skeleton className="h-3 w-20" />
        <Skeleton className="h-5 w-3/4" />
        <Skeleton className="h-3 w-28" />
        <Skeleton className="h-4 w-16" />
      </div>
    </div>
  )
}

export function ProductGridSkeleton({
  count = 6,
  className = '',
}: {
  count?: number
  className?: string
}) {
  return (
    <section
      aria-hidden="true"
      className={`grid gap-gutter sm:grid-cols-2 xl:grid-cols-3 ${className}`}
    >
      {Array.from({ length: count }).map((_, index) => (
        <ProductCardSkeleton key={index} />
      ))}
    </section>
  )
}

export function HomePageSkeleton() {
  return (
    <main aria-busy="true">
      <section className="mx-auto max-w-container-max px-margin-mobile pt-4 md:px-margin-desktop md:pt-6">
        <Skeleton className="aspect-[1.91/1] max-h-[582px] min-h-[322px] w-full rounded-[28px] md:min-h-[462px]" />
      </section>

      <section className="mx-auto max-w-container-max px-margin-mobile py-section-gap md:px-margin-desktop">
        <Skeleton className="mb-3 h-3 w-40" />
        <Skeleton className="mb-8 h-8 w-80 max-w-full" />
        <div className="grid gap-gutter md:grid-cols-2">
          <Skeleton className="aspect-[1.95/1] rounded-[28px]" />
          <Skeleton className="aspect-[1.95/1] rounded-[28px]" />
        </div>
      </section>

      <section className="mx-auto max-w-container-max px-margin-mobile pb-section-gap md:px-margin-desktop">
        <div className="mb-8 flex items-end justify-between border-b border-outline-variant/30 pb-4">
          <div className="space-y-3">
            <Skeleton className="h-3 w-28" />
            <Skeleton className="h-8 w-64 max-w-full" />
          </div>
          <Skeleton className="hidden h-10 w-28 rounded-full md:block" />
        </div>
        <div className="grid gap-gutter sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <ProductCardSkeleton key={index} />
          ))}
        </div>
      </section>
    </main>
  )
}

export function ProductDetailsSkeleton() {
  return (
    <main
      aria-busy="true"
      className="mx-auto max-w-container-max px-margin-mobile pb-section-gap pt-4 md:px-margin-desktop md:pt-6"
    >
      <Skeleton className="mb-8 h-3 w-56 max-w-full md:mb-10" />
      <div className="grid grid-cols-1 gap-6 md:grid-cols-[minmax(0,520px)_minmax(0,1fr)] md:items-start lg:gap-10">
        <div className="flex flex-col space-y-3 md:justify-self-center">
          <Skeleton className="mx-auto aspect-[4/5] w-full max-w-[360px]" />
          <div className="flex gap-2">
            {Array.from({ length: 6 }).map((_, index) => (
              <Skeleton className="aspect-square h-16 w-16 shrink-0" key={index} />
            ))}
          </div>
        </div>
        <div className="space-y-4">
          <Skeleton className="h-3 w-28" />
          <Skeleton className="h-10 w-3/4" />
          <Skeleton className="h-4 w-44" />
          <Skeleton className="h-8 w-32" />
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-12 w-full rounded-full" />
          <Skeleton className="h-12 w-full rounded-full" />
        </div>
      </div>
    </main>
  )
}

/** Content-area fallback used while a lazy route chunk is fetched. */
export function PageSkeleton() {
  return (
    <main
      aria-busy="true"
      className="mx-auto max-w-container-max px-margin-mobile pb-section-gap pt-4 md:px-margin-desktop md:pt-6"
    >
      <Skeleton className="mb-4 h-3 w-48" />
      <Skeleton className="mb-8 h-9 w-64 max-w-full" />
      <ProductGridSkeleton count={6} />
    </main>
  )
}

export function AdminPageSkeleton() {
  return (
    <div aria-busy="true" className="space-y-6">
      <Skeleton className="h-8 w-56 max-w-full" />
      <div className="space-y-3 rounded-2xl border border-slate-200 p-5 dark:border-slate-800">
        {Array.from({ length: 7 }).map((_, index) => (
          <Skeleton className="h-14 w-full" key={index} />
        ))}
      </div>
    </div>
  )
}
