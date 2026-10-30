import { useEffect, useId, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ProductService } from '../../api/services/ProductService'
import { useApiQuery } from '../../hooks/useApiQuery'
import type { Product } from '../../types/models'
import { formatCurrency } from '../../utils/format'
import { MaterialIcon } from '../ui/MaterialIcon'
import { SmartImage } from '../ui/SmartImage'

/** Suggestions stay quiet until the shopper has typed something meaningful. */
export const SEARCH_MIN_LENGTH = 3
/** Wait for a pause in typing before spending a request on suggestions. */
export const SEARCH_DEBOUNCE_MS = 350
export const SEARCH_SUGGESTION_LIMIT = 5

function useDebouncedValue(value: string, delay: number) {
  const [debounced, setDebounced] = useState(value)

  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delay)
    return () => window.clearTimeout(timer)
  }, [value, delay])

  return debounced
}

interface ProductSearchFieldProps {
  value: string
  onChange: (value: string) => void
  /** Run the full search (form submit or "View all results"). */
  onSearch: (term: string) => void
  /** Called right before navigating away, so callers can close menus. */
  onNavigate?: () => void
  /** When false, no suggestions are fetched or rendered (e.g. a closed drawer). */
  enabled?: boolean
  autoFocus?: boolean
  placeholder?: string
  className?: string
  inputClassName?: string
  iconClassName?: string
}

export function ProductSearchField({
  value,
  onChange,
  onSearch,
  onNavigate,
  enabled = true,
  autoFocus = false,
  placeholder = 'Search for a scent...',
  className = '',
  inputClassName = '',
  iconClassName = 'shrink-0 text-[20px] text-onyx-black/70',
}: ProductSearchFieldProps) {
  const navigate = useNavigate()
  const containerRef = useRef<HTMLDivElement>(null)
  const listId = useId()
  const [open, setOpen] = useState(false)
  const [activeIndex, setActiveIndex] = useState(-1)

  const term = value.trim()
  const debouncedTerm = useDebouncedValue(term, SEARCH_DEBOUNCE_MS)
  const canQuery = enabled && debouncedTerm.length >= SEARCH_MIN_LENGTH

  const searchQuery = useApiQuery({
    queryKey: ['products', 'search', debouncedTerm],
    queryFn: () => ProductService.search(debouncedTerm, SEARCH_SUGGESTION_LIMIT),
    enabled: canQuery,
  })

  const matches = useMemo(
    () => (canQuery ? (searchQuery.data ?? []).slice(0, SEARCH_SUGGESTION_LIMIT) : []),
    [canQuery, searchQuery.data],
  )
  const isWaiting =
    enabled &&
    term.length >= SEARCH_MIN_LENGTH &&
    (debouncedTerm !== term || (canQuery && searchQuery.isFetching))
  const showDropdown = open && enabled && term.length >= SEARCH_MIN_LENGTH
  const showViewAll = canQuery && !isWaiting && matches.length > 0
  const optionCount = matches.length + (showViewAll ? 1 : 0)

  const closeDropdown = () => {
    setOpen(false)
    setActiveIndex(-1)
  }

  const goToSearch = () => {
    closeDropdown()
    onSearch(term)
  }

  const selectProduct = (product: Product) => {
    closeDropdown()
    onNavigate?.()
    navigate(`/products/${product.slug}`)
  }

  useEffect(() => {
    if (!open) return

    const handlePointerDown = (event: MouseEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) {
        setOpen(false)
        setActiveIndex(-1)
      }
    }

    document.addEventListener('mousedown', handlePointerDown)
    return () => document.removeEventListener('mousedown', handlePointerDown)
  }, [open])

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    if (!term) return
    if (activeIndex >= 0 && activeIndex < matches.length) {
      selectProduct(matches[activeIndex])
      return
    }
    goToSearch()
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Escape') {
      closeDropdown()
      return
    }

    if (!showDropdown || optionCount === 0) return

    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setActiveIndex((index) => (index + 1) % optionCount)
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setActiveIndex((index) => (index - 1 + optionCount) % optionCount)
    } else if (event.key === 'Enter' && activeIndex >= 0) {
      event.preventDefault()
      if (activeIndex < matches.length) selectProduct(matches[activeIndex])
      else goToSearch()
    }
  }

  const handleChange = (next: string) => {
    onChange(next)
    setActiveIndex(-1)
    setOpen(next.trim().length >= SEARCH_MIN_LENGTH)
  }

  return (
    <div className={`relative flex items-center ${className}`} ref={containerRef}>
      <MaterialIcon name="search" className={iconClassName} />
      <form className="flex-1" onSubmit={handleSubmit} role="search">
        <input
          aria-autocomplete="list"
          aria-controls={showDropdown ? listId : undefined}
          aria-expanded={showDropdown}
          autoFocus={autoFocus}
          className={inputClassName}
          onChange={(event) => handleChange(event.target.value)}
          onFocus={() => {
            if (term.length >= SEARCH_MIN_LENGTH) setOpen(true)
          }}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          role="combobox"
          type="text"
          value={value}
        />
      </form>

      {showDropdown ? (
        <div
          className="siora-dropdown-enter absolute left-0 right-0 top-[calc(100%+0.55rem)] z-[60] overflow-hidden rounded-2xl border border-[#e7ddcf] bg-[#fffdfa] shadow-[0_24px_60px_rgba(17,17,17,0.18)]"
          id={listId}
          role="listbox"
        >
          {isWaiting ? (
            <div className="flex items-center gap-2.5 px-4 py-3.5 text-[11px] uppercase tracking-[0.18em] text-on-surface-variant">
              <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-champagne-gold border-t-transparent" />
              Searching…
            </div>
          ) : matches.length === 0 ? (
            <p className="px-4 py-4 text-sm text-on-surface-variant">
              No products found for “{term}”.
            </p>
          ) : (
            <ul className="max-h-[22rem] overflow-y-auto py-1.5">
              {matches.map((product, index) => (
                <li key={product.id}>
                  <Link
                    aria-selected={activeIndex === index}
                    className={`flex items-center gap-3 px-3 py-2.5 transition-colors ${
                      activeIndex === index ? 'bg-[#f4ead9]' : 'hover:bg-[#f8f1e6]'
                    }`}
                    onClick={() => {
                      closeDropdown()
                      onNavigate?.()
                    }}
                    onMouseEnter={() => setActiveIndex(index)}
                    role="option"
                    to={`/products/${product.slug}`}
                  >
                    <span className="flex h-12 w-10 shrink-0 items-center justify-center overflow-hidden rounded-md bg-surface-container-low">
                      {product.imageUrl ? (
                        <SmartImage
                          alt=""
                          className="h-full w-full"
                          imgClassName="h-full w-full object-cover"
                          src={product.imageUrl}
                        />
                      ) : (
                        <MaterialIcon name="image" className="text-[18px] text-stone-400" />
                      )}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-onyx-black">
                        {product.name}
                      </span>
                      <span className="block truncate text-[11px] uppercase tracking-[0.16em] text-on-surface-variant">
                        {[product.brand, product.category].filter(Boolean).join(' · ')}
                      </span>
                    </span>
                    <span className="shrink-0 text-sm font-medium text-stone-900">
                      {formatCurrency(product.price)}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}

          {showViewAll ? (
            <button
              aria-selected={activeIndex === matches.length}
              className={`flex w-full items-center justify-between border-t border-[#e7ddcf] px-4 py-3 text-left text-[11px] font-medium uppercase tracking-[0.18em] text-onyx-black transition-colors ${
                activeIndex === matches.length ? 'bg-[#f4ead9]' : 'hover:bg-[#f8f1e6]'
              }`}
              onClick={goToSearch}
              onMouseEnter={() => setActiveIndex(matches.length)}
              role="option"
              type="button"
            >
              <span className="truncate">View all results</span>
              <MaterialIcon name="arrow_forward" className="ml-2 shrink-0 text-[16px]" />
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}
