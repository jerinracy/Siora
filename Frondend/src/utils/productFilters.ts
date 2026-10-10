/** Query-parameter state for the storefront product listing.
 *
 * Filters live in the URL (repeated params, e.g. `?gender=men&brand=a&brand=b`)
 * so refresh, sharing, and browser Back/Forward all reproduce the same listing.
 */
export type ProductFilterGroup = 'genders' | 'brands' | 'collections' | 'categories'

export const FILTER_GROUPS: ProductFilterGroup[] = [
  'genders',
  'collections',
  'brands',
  'categories',
]

/**
 * Groups rendered in the sidebar, in display order.
 *
 * "Category" is backed by the real `categories` group, so the list is built from
 * the categories actually in the database (via the facet endpoint, which also
 * respects the other selected filters). The `genders` group is not rendered as
 * its own section, but it stays fully supported by the API, the URL and the
 * active-filter chips so existing links such as `/products?gender=men` keep
 * filtering correctly.
 */
export const SIDEBAR_FILTER_GROUPS: ProductFilterGroup[] = [
  'categories',
  'collections',
  'brands',
]

/** URL query parameter each group is serialised to. */
export const FILTER_PARAM_BY_GROUP: Record<ProductFilterGroup, string> = {
  genders: 'gender',
  brands: 'brand',
  collections: 'collection',
  categories: 'category',
}

export const FILTER_GROUP_TITLES: Record<ProductFilterGroup, string> = {
  genders: 'Gender',
  brands: 'Brand',
  collections: 'Collection',
  categories: 'Category',
}

export interface ProductFilterSelection {
  genders: string[]
  brands: string[]
  collections: string[]
  categories: string[]
}

export const EMPTY_FILTER_SELECTION: ProductFilterSelection = {
  genders: [],
  brands: [],
  collections: [],
  categories: [],
}

export interface ProductFilterOption {
  value: string
  label: string
  count: number
}

export type ProductFilterOptions = Record<ProductFilterGroup, ProductFilterOption[]>

export const EMPTY_FILTER_OPTIONS: ProductFilterOptions = {
  genders: [],
  brands: [],
  collections: [],
  categories: [],
}

function readValues(params: URLSearchParams, key: string): string[] {
  const seen = new Set<string>()
  params.getAll(key).forEach((raw) => {
    const value = raw.trim()
    if (value) seen.add(value)
  })
  return [...seen]
}

export function parseProductFilters(search: string): ProductFilterSelection {
  const params = new URLSearchParams(search)
  return FILTER_GROUPS.reduce<ProductFilterSelection>(
    (selection, group) => ({
      ...selection,
      [group]: readValues(params, FILTER_PARAM_BY_GROUP[group]),
    }),
    { ...EMPTY_FILTER_SELECTION },
  )
}

export function hasActiveFilters(selection: ProductFilterSelection): boolean {
  return FILTER_GROUPS.some((group) => selection[group].length > 0)
}

export function countActiveFilters(selection: ProductFilterSelection): number {
  return FILTER_GROUPS.reduce((total, group) => total + selection[group].length, 0)
}

/** Toggle one value inside one group, leaving every other group untouched. */
export function toggleFilterValue(
  selection: ProductFilterSelection,
  group: ProductFilterGroup,
  value: string,
): ProductFilterSelection {
  const current = selection[group]
  const next = current.includes(value)
    ? current.filter((item) => item !== value)
    : [...current, value]

  return { ...selection, [group]: next }
}

/** Build the listing URL for a selection, preserving any extra params (e.g. `q`). */
export function buildProductsHref(
  selection: ProductFilterSelection,
  extra: Record<string, string> = {},
): string {
  const params = new URLSearchParams()

  FILTER_GROUPS.forEach((group) => {
    selection[group].forEach((value) => params.append(FILTER_PARAM_BY_GROUP[group], value))
  })
  Object.entries(extra).forEach(([key, value]) => {
    if (value) params.set(key, value)
  })

  const query = params.toString()
  return query ? `/products?${query}` : '/products'
}

/** API params for `GET /products`. */
export function toProductQueryParams(selection: ProductFilterSelection): Record<string, string[]> {
  const params: Record<string, string[]> = {}
  FILTER_GROUPS.forEach((group) => {
    if (selection[group].length > 0) {
      params[FILTER_PARAM_BY_GROUP[group]] = selection[group]
    }
  })
  return params
}

/** API params for `GET /products/filter-options`. */
export function toFilterOptionsQueryParams(
  selection: ProductFilterSelection,
  q?: string,
): Record<string, string | string[]> {
  const params: Record<string, string | string[]> = { ...toProductQueryParams(selection) }
  if (q) params.q = q
  return params
}
