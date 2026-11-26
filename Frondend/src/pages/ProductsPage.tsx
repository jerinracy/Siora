import { useEffect, useMemo, useState } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { ProductCard } from '../components/common/ProductCard'
import { ProductFilters } from '../components/common/ProductFilters'
import { StateView } from '../components/common/StateView'
import { ProductGridSkeleton } from '../components/ui/Skeleton'
import { MaterialIcon } from '../components/ui/MaterialIcon'
import { useApiQuery } from '../hooks/useApiQuery'
import { ProductFilterService } from '../api/services/CollectionService'
import { ProductService } from '../api/services/ProductService'
import type {
  ProductFilterGroup,
  ProductFilterSelection,
} from '../utils/productFilters'
import {
  buildProductsHref,
  countActiveFilters,
  EMPTY_FILTER_OPTIONS,
  EMPTY_FILTER_SELECTION,
  FILTER_GROUPS,
  FILTER_GROUP_TITLES,
  parseProductFilters,
  toFilterOptionsQueryParams,
  toProductQueryParams,
  toggleFilterValue,
} from '../utils/productFilters'

/** Cards shown per page. */
const PAGE_SIZE = 6
/** Max products the API will return in one request (server-side cap). */
const CATALOG_PAGE_LIMIT = 200

export function ProductsPage() {
  const location = useLocation()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()

  const selection = useMemo(
    () => parseProductFilters(location.search),
    [location.search],
  )
  const searchTerm = searchParams.get('q')?.trim() || ''
  const activeFilterCount = countActiveFilters(selection)
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false)

  useEffect(() => {
    if (!mobileFiltersOpen) return
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = previousOverflow
    }
  }, [mobileFiltersOpen])

  // Page state is derived from the URL, so a filter change (or a refresh, or a
  // shared link) can never leave the user stranded on an out-of-range page.
  const [pageParam] = useSearchParams()
  const requestedPage = Number(pageParam.get('page') ?? '1')
  const currentPage = Number.isFinite(requestedPage) && requestedPage > 0 ? requestedPage : 1

  const filterOptionsQuery = useApiQuery({
    queryKey: ['products', 'filter-options', selection, searchTerm],
    queryFn: () =>
      ProductFilterService.getOptions(
        toFilterOptionsQueryParams(selection, searchTerm || undefined),
      ),
  })

  // Filtering, ordering and visibility all happen in the database query; the page
  // then slices the filtered set. `GET /products` returns a bare array (no total
  // count in the contract), so one request fetches the whole filtered page-window
  // instead of guessing the total from a single server page.
  const listQuery = useApiQuery({
    queryKey: ['products', 'listing', selection, searchTerm],
    queryFn: () =>
      ProductService.getAll({
        ...toProductQueryParams(selection),
        ...(searchTerm ? { q: searchTerm } : {}),
        limit: CATALOG_PAGE_LIMIT,
      }),
    keepPreviousData: true,
  })

  const filteredList = useMemo(() => listQuery.data ?? [], [listQuery.data])
  const totalPages = Math.max(1, Math.ceil(filteredList.length / PAGE_SIZE))
  const startIndex = (currentPage - 1) * PAGE_SIZE
  const list = useMemo(
    () => filteredList.slice(startIndex, startIndex + PAGE_SIZE),
    [filteredList, startIndex],
  )
  const filterOptions = filterOptionsQuery.data

  /** Write a new filter selection to the URL, resetting pagination. */
  const applySelection = (next: ProductFilterSelection) => {
    const href = buildProductsHref(next, searchTerm ? { q: searchTerm } : {})
    navigate(href, { replace: false })
  }

  const handleToggle = (group: ProductFilterGroup, value: string) => {
    applySelection(toggleFilterValue(selection, group, value))
  }

  const handleClearAll = () => {
    applySelection(EMPTY_FILTER_SELECTION)
  }

  const removeChip = (group: ProductFilterGroup, value: string) => {
    applySelection(toggleFilterValue(selection, group, value))
  }

  const goToPage = (page: number) => {
    const params = new URLSearchParams(searchParams)
    if (page <= 1) params.delete('page')
    else params.set('page', String(page))
    const query = params.toString()
    navigate(query ? `/products?${query}` : '/products')
  }

  const visiblePages = Math.min(totalPages, 5)
  const firstPage = Math.max(1, Math.min(currentPage - 2, totalPages - visiblePages + 1))
  const pageNumbers = Array.from({ length: visiblePages }, (_, index) => firstPage + index)

  const optionLabel = (group: ProductFilterGroup, value: string) =>
    filterOptions?.[group]?.find((option) => option.value === value)?.label ?? value

  const chips = FILTER_GROUPS.flatMap((group) =>
    selection[group].map((value) => ({ group, value, label: optionLabel(group, value) })),
  )

  return (
    <main className="mx-auto max-w-container-max px-margin-mobile pb-16 pt-4 md:px-margin-desktop md:pb-section-gap md:pt-6">
      <section className="mb-6">
        <nav className="mb-3 flex flex-wrap" aria-label="Breadcrumb">
          <ol className="flex flex-wrap items-center space-x-2 text-xs font-medium">
            <li className="text-on-surface-variant">Home</li>
            <li className="text-on-surface-variant">/</li>
            <li className="text-onyx-black">Siora Collection</li>
          </ol>
        </nav>
        <div className="flex flex-col gap-3 border-b border-outline-variant/30 pb-4 md:flex-row md:items-baseline md:justify-between">
          <div className="flex flex-wrap items-baseline gap-2.5 sm:gap-4">
            <h1 className="font-headline-lg text-2xl sm:text-3xl md:text-headline-lg">Siora Collection</h1>
            <span className="font-body-md text-sm text-on-surface-variant tabular-nums">
              {listQuery.isLoading ? '…' : `${filteredList.length} products`}
            </span>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 md:gap-8">
            <button
              className="flex h-10 items-center gap-2 rounded-control border border-stone-200 bg-pure-white px-3.5 text-sm font-medium text-onyx-black shadow-2xs transition-colors hover:border-champagne-gold lg:hidden"
              onClick={() => setMobileFiltersOpen(true)}
              type="button"
            >
              <MaterialIcon className="text-[18px]" name="tune" />
              <span>Filters</span>
              {activeFilterCount > 0 ? (
                <span className="flex h-5 min-w-5 items-center justify-center rounded-md bg-champagne-gold px-1 text-[11px] font-medium text-pure-white tabular-nums">
                  {activeFilterCount}
                </span>
              ) : null}
            </button>
            <button className="flex h-10 items-center gap-1.5 text-xs font-medium text-stone-700 sm:text-sm" type="button">
              <span>Sort: Best selling</span>
              <MaterialIcon className="text-[18px]" name="expand_more" />
            </button>
            <div className="hidden items-center space-x-4 border-l border-outline-variant/30 pl-8 md:flex">
              <MaterialIcon name="grid_view" />
              <MaterialIcon className="text-on-surface-variant" name="view_list" />
            </div>
          </div>
        </div>
      </section>

      {chips.length > 0 ? (
        <section className="mb-6 flex flex-wrap items-center gap-2" aria-label="Active filters">
          {chips.map((chip) => (
            <button
              className="flex min-h-[36px] items-center gap-2 rounded-control border border-stone-200 bg-pure-white px-3 py-1.5 text-xs transition-colors hover:border-champagne-gold"
              key={`${chip.group}:${chip.value}`}
              onClick={() => removeChip(chip.group, chip.value)}
              title={`Remove ${FILTER_GROUP_TITLES[chip.group]} filter`}
              type="button"
            >
              <span className="text-on-surface-variant">
                {FILTER_GROUP_TITLES[chip.group]}:
              </span>
              <span className="font-medium text-onyx-black">{chip.label}</span>
              <MaterialIcon name="close" className="text-[15px] text-stone-400" />
            </button>
          ))}
          <button
            className="ml-1 min-h-[36px] px-2 text-xs font-medium text-champagne-gold underline underline-offset-4 hover:text-onyx-black"
            onClick={handleClearAll}
            type="button"
          >
            Clear all
          </button>
        </section>
      ) : null}

      <div className="flex gap-gutter">
        <aside className="hidden w-64 shrink-0 lg:block">
          <ProductFilters
            isLoadingOptions={filterOptionsQuery.isFetching}
            isUpdating={filterOptionsQuery.isFetching}
            onClearAll={handleClearAll}
            onToggle={handleToggle}
            options={filterOptions ?? EMPTY_FILTER_OPTIONS}
            selection={selection}
          />
        </aside>

        <div
          className={`fixed inset-0 z-50 lg:hidden ${mobileFiltersOpen ? 'pointer-events-auto' : 'pointer-events-none'}`}
        >
          <div
            className={`absolute inset-0 bg-onyx-black/60 backdrop-blur-sm transition-opacity duration-300 ${
              mobileFiltersOpen ? 'opacity-100' : 'opacity-0'
            }`}
            onClick={() => setMobileFiltersOpen(false)}
          />
          <aside
            className={`absolute inset-y-0 right-0 flex h-[100dvh] w-[85vw] max-w-xs flex-col bg-pure-white shadow-2xl transition-transform duration-300 ease-siora sm:max-w-sm ${
              mobileFiltersOpen ? 'translate-x-0' : 'translate-x-full'
            }`}
          >
            <div className="flex items-center justify-between border-b border-outline-variant/30 px-5 py-4">
              <div className="flex items-center gap-2">
                <MaterialIcon className="text-champagne-gold text-[20px]" name="tune" />
                <h2 className="font-headline-md text-lg font-medium text-onyx-black">
                  Filter fragrances
                </h2>
              </div>
              <button
                aria-label="Close filters"
                className="flex h-10 w-10 items-center justify-center rounded-control text-on-surface-variant transition-colors hover:bg-stone-100 hover:text-onyx-black"
                onClick={() => setMobileFiltersOpen(false)}
                type="button"
              >
                <MaterialIcon name="close" />
              </button>
            </div>

            <div className="custom-scrollbar flex-1 space-y-6 overflow-y-auto overscroll-contain p-5">
              <ProductFilters
                isLoadingOptions={filterOptionsQuery.isFetching}
                isUpdating={filterOptionsQuery.isFetching}
                onClearAll={handleClearAll}
                onToggle={handleToggle}
                options={filterOptions ?? EMPTY_FILTER_OPTIONS}
                selection={selection}
                variant="mobile"
              />
            </div>

            <div className="border-t border-outline-variant/30 bg-ivory-cream/60 p-4">
              <button
                className="h-11 w-full rounded-control bg-onyx-black text-center text-sm font-medium text-pure-white transition-colors hover:bg-stone-800"
                onClick={() => setMobileFiltersOpen(false)}
                type="button"
              >
                Show {filteredList.length} results
              </button>
            </div>
          </aside>
        </div>

        <div className="flex flex-1 flex-col gap-6">
          {listQuery.isLoading ? <ProductGridSkeleton count={PAGE_SIZE} /> : null}
          {listQuery.isError ? (
            <StateView
              actionLabel="Retry"
              description="Unable to reach the product catalog API."
              icon="error"
              onAction={() => void listQuery.refetch()}
              title="Could not load products"
            />
          ) : null}
          {!listQuery.isLoading && !listQuery.isError && list.length === 0 ? (
            <StateView
              actionLabel={activeFilterCount > 0 ? 'Clear All Filters' : undefined}
              description={
                activeFilterCount > 0
                  ? 'No fragrances match this combination. Try removing a filter.'
                  : 'Adjust filters or clear your search.'
              }
              icon="inventory_2"
              onAction={activeFilterCount > 0 ? handleClearAll : undefined}
              title="No fragrances found"
            />
          ) : null}

          <section
            aria-busy={listQuery.isFetching}
            className={`grid grid-cols-2 gap-3.5 transition-opacity duration-200 sm:gap-6 xl:grid-cols-3 ${
              listQuery.isFetching && !listQuery.isLoading ? 'opacity-60' : 'opacity-100'
            }`}
          >
            {list.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </section>

          {list.length > 0 ? (
            <div className="flex flex-wrap items-center justify-center gap-3 border-t border-outline-variant/30 pt-4 sm:justify-between">
              <p className="text-center text-sm text-on-surface-variant tabular-nums sm:text-left">
                Page {currentPage} of {totalPages} · {filteredList.length} shown
              </p>
              <div className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2">
                <button
                  className="h-10 rounded-control border border-stone-200 px-3.5 text-xs font-medium text-on-surface-variant transition-colors hover:border-champagne-gold hover:text-onyx-black disabled:cursor-not-allowed disabled:opacity-50 sm:text-sm"
                  disabled={currentPage === 1 || listQuery.isFetching}
                  onClick={() => goToPage(Math.max(1, currentPage - 1))}
                  type="button"
                >
                  Previous
                </button>
                {pageNumbers.map((page) => (
                  <button
                    className={`h-10 w-10 rounded-control text-xs font-medium tabular-nums transition-colors sm:text-sm ${
                      page === currentPage
                        ? 'bg-onyx-black text-pure-white'
                        : 'border border-stone-200 text-on-surface-variant hover:border-champagne-gold hover:text-onyx-black'
                    }`}
                    key={page}
                    onClick={() => goToPage(page)}
                    type="button"
                  >
                    {page}
                  </button>
                ))}
                <button
                  className="h-10 rounded-control border border-stone-200 px-3.5 text-xs font-medium text-on-surface-variant transition-colors hover:border-champagne-gold hover:text-onyx-black disabled:cursor-not-allowed disabled:opacity-50 sm:text-sm"
                  disabled={currentPage >= totalPages || listQuery.isFetching}
                  onClick={() => goToPage(Math.min(totalPages, currentPage + 1))}
                  type="button"
                >
                  Next
                </button>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </main>
  )
}
