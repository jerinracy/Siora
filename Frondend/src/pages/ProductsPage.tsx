import { useMemo, useState } from 'react'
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
      <section className="mb-stack-lg">
        <nav className="mb-4 flex flex-wrap" aria-label="Breadcrumb">
          <ol className="flex flex-wrap items-center space-x-2">
            <li className="font-label-sm text-label-sm uppercase tracking-widest text-on-surface-variant">Home</li>
            <li className="font-label-sm text-label-sm text-on-surface-variant">/</li>
            <li className="font-label-sm text-label-sm font-semibold uppercase tracking-widest text-onyx-black">Siora Collection</li>
          </ol>
        </nav>
        <div className="flex flex-col gap-4 border-b border-outline-variant/30 pb-stack-md md:flex-row md:items-baseline md:justify-between">
          <div className="flex flex-wrap items-baseline gap-2 sm:gap-4">
            <h1 className="font-headline-lg text-3xl md:text-headline-lg">Siora Collection</h1>
            <span className="font-body-md text-body-md italic text-on-surface-variant">
              {listQuery.isLoading ? '…' : `${filteredList.length} Products`}
            </span>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 md:gap-8">
            <button
              className="flex items-center gap-2 rounded-full border border-outline-variant/50 bg-pure-white px-4 py-2 font-label-sm text-label-sm uppercase tracking-wider text-onyx-black shadow-sm transition-colors hover:border-champagne-gold lg:hidden"
              onClick={() => setMobileFiltersOpen(true)}
              type="button"
            >
              <MaterialIcon className="text-sm" name="tune" />
              <span>Filters</span>
              {activeFilterCount > 0 ? (
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-champagne-gold text-[10px] font-bold text-pure-white">
                  {activeFilterCount}
                </span>
              ) : null}
            </button>
            <button className="flex items-center space-x-2 font-label-lg text-label-lg uppercase tracking-wider" type="button">
              <span>Sort By: Best Selling</span>
              <MaterialIcon className="text-sm" name="expand_more" />
            </button>
            <div className="hidden items-center space-x-4 border-l border-outline-variant/30 pl-8 md:flex">
              <MaterialIcon name="grid_view" />
              <MaterialIcon className="text-on-surface-variant" name="view_list" />
            </div>
          </div>
        </div>
      </section>

      {chips.length > 0 ? (
        <section className="mb-stack-lg flex flex-wrap items-center gap-2" aria-label="Active filters">
          {chips.map((chip) => (
            <button
              className="flex items-center gap-2 rounded-full border border-outline-variant/30 bg-pure-white px-3.5 py-1.5 transition-colors hover:border-champagne-gold"
              key={`${chip.group}:${chip.value}`}
              onClick={() => removeChip(chip.group, chip.value)}
              title={`Remove ${FILTER_GROUP_TITLES[chip.group]} filter`}
              type="button"
            >
              <span className="text-[10px] uppercase tracking-widest text-on-surface-variant">
                {FILTER_GROUP_TITLES[chip.group]}
              </span>
              <span className="font-label-sm text-label-sm text-onyx-black">{chip.label}</span>
              <MaterialIcon name="close" />
            </button>
          ))}
          <button
            className="ml-1 font-label-sm text-label-sm uppercase text-champagne-gold underline underline-offset-4 hover:text-onyx-black"
            onClick={handleClearAll}
            type="button"
          >
            Clear All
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
            className={`absolute inset-y-0 right-0 flex w-[86vw] max-w-xs flex-col bg-pure-white shadow-2xl transition-transform duration-300 sm:max-w-sm ${
              mobileFiltersOpen ? 'translate-x-0' : 'translate-x-full'
            }`}
          >
            <div className="flex items-center justify-between border-b border-outline-variant/30 p-5">
              <div className="flex items-center gap-2">
                <MaterialIcon className="text-champagne-gold" name="tune" />
                <h2 className="font-headline-md text-lg font-semibold tracking-wide text-onyx-black">
                  Filter Fragrances
                </h2>
              </div>
              <button
                aria-label="Close filters"
                className="flex h-9 w-9 items-center justify-center rounded-full text-on-surface-variant transition hover:bg-ivory-cream hover:text-onyx-black"
                onClick={() => setMobileFiltersOpen(false)}
                type="button"
              >
                <MaterialIcon name="close" />
              </button>
            </div>

            <div className="custom-scrollbar flex-1 space-y-8 overflow-y-auto p-5">
              <ProductFilters
                isLoadingOptions={filterOptionsQuery.isFetching}
                isUpdating={filterOptionsQuery.isFetching}
                onClearAll={handleClearAll}
                onToggle={handleToggle}
                options={filterOptions ?? EMPTY_FILTER_OPTIONS}
                selection={selection}
              />
            </div>

            <div className="border-t border-outline-variant/30 bg-ivory-cream/50 p-4">
              <button
                className="w-full rounded-full bg-onyx-black py-3 text-center text-xs font-semibold uppercase tracking-wider text-pure-white transition hover:bg-champagne-gold hover:text-onyx-black"
                onClick={() => setMobileFiltersOpen(false)}
                type="button"
              >
                Show Results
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
            className={`grid gap-gutter transition-opacity duration-200 sm:grid-cols-2 xl:grid-cols-3 ${
              listQuery.isFetching && !listQuery.isLoading ? 'opacity-60' : 'opacity-100'
            }`}
          >
            {list.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </section>

          {list.length > 0 ? (
            <div className="flex flex-wrap items-center justify-center gap-3 border-t border-outline-variant/30 pt-4 sm:justify-between">
              <p className="text-center text-sm text-on-surface-variant sm:text-left">
                Page {currentPage} of {totalPages} · {filteredList.length} shown
              </p>
              <div className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2">
                <button
                  className="rounded-full border border-outline-variant/40 px-3 py-2 text-xs font-semibold uppercase tracking-[0.2em] text-on-surface-variant transition-colors hover:border-champagne-gold hover:text-onyx-black disabled:cursor-not-allowed disabled:opacity-50 sm:text-sm"
                  disabled={currentPage === 1 || listQuery.isFetching}
                  onClick={() => goToPage(Math.max(1, currentPage - 1))}
                  type="button"
                >
                  Previous
                </button>
                {pageNumbers.map((page) => (
                  <button
                    className={`h-9 w-9 rounded-full text-xs font-semibold transition-colors sm:h-10 sm:w-10 sm:text-sm ${
                      page === currentPage
                        ? 'bg-champagne-gold text-pure-white'
                        : 'border border-outline-variant/40 text-on-surface-variant hover:border-champagne-gold hover:text-onyx-black'
                    }`}
                    key={page}
                    onClick={() => goToPage(page)}
                    type="button"
                  >
                    {page}
                  </button>
                ))}
                <button
                  className="rounded-full border border-outline-variant/40 px-3 py-2 text-xs font-semibold uppercase tracking-[0.2em] text-on-surface-variant transition-colors hover:border-champagne-gold hover:text-onyx-black disabled:cursor-not-allowed disabled:opacity-50 sm:text-sm"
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
