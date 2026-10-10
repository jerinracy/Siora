import type { HeroSlide } from '../types/models'

export const PRODUCTS_ROUTE = '/products'

export const DEFAULT_CTA_LABEL = 'Shop Now'

interface ResolvedDestination {
  /** Route + query string used by the existing product listing page. */
  to: string
  label: string
  /** Human readable summary for admin previews. */
  summary: string
}

function appendParam(params: URLSearchParams, key: string, value?: string | number) {
  if (value === undefined || value === null || value === '') return
  params.append(key, String(value))
}

export interface FilterLookup {
  /** Slug is what the product API filters on; name is only for display. */
  category: (id: number | string) => { slug: string; name: string } | undefined
  collection: (id: number | string) => { slug: string; name: string } | undefined
}

/**
 * Turns a slider's structured CTA configuration into a product-listing URL.
 * No slider ever stores a URL: the query string is derived from the filters so
 * the destination keeps working after refresh and direct link access.
 */
export function resolveSliderDestination(
  slide: HeroSlide,
  lookup: FilterLookup,
): ResolvedDestination {
  const label = slide.ctaLabel?.trim() || DEFAULT_CTA_LABEL
  const filters = slide.ctaFilters ?? []
  const isFiltered = slide.ctaDestinationType === 'filtered_products' && filters.length > 0

  if (!isFiltered) {
    return { to: PRODUCTS_ROUTE, label, summary: 'All products' }
  }

  const params = new URLSearchParams()
  const summaryParts: string[] = []

  for (const filter of filters) {
    if (filter.filterType === 'category' && filter.categoryId !== undefined) {
      const match = lookup.category(filter.categoryId)
      if (match) {
        appendParam(params, 'category', match.slug)
        summaryParts.push(match.name)
      }
    }

    if (filter.filterType === 'collection' && filter.collectionId !== undefined) {
      const match = lookup.collection(filter.collectionId)
      if (match) {
        appendParam(params, 'collection', match.slug)
        summaryParts.push(match.name)
      }
    }
  }

  if (params.toString().length === 0) {
    return { to: PRODUCTS_ROUTE, label, summary: 'All products' }
  }

  return {
    to: `${PRODUCTS_ROUTE}?${params.toString()}`,
    label,
    summary: summaryParts.filter(Boolean).join(' + ') || 'Filtered products',
  }
}

/** Whether the slider should render a call-to-action button at all. */
export function hasSliderCta(slide: HeroSlide): boolean {
  return slide.ctaEnabled !== false
}
