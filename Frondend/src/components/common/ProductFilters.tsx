import { useMemo } from 'react'
import { MaterialIcon } from '../ui/MaterialIcon'
import type {
  ProductFilterGroup,
  ProductFilterOption,
  ProductFilterOptions,
  ProductFilterSelection,
} from '../../utils/productFilters'
import { FILTER_GROUP_TITLES, SIDEBAR_FILTER_GROUPS } from '../../utils/productFilters'

interface ProductFiltersProps {
  options: ProductFilterOptions
  selection: ProductFilterSelection
  isLoadingOptions: boolean
  isUpdating: boolean
  onToggle: (group: ProductFilterGroup, value: string) => void
  onClearAll: () => void
  variant?: 'desktop' | 'mobile'
}

/** Rows visible before a filter list starts scrolling on its own. */
const VISIBLE_ROWS = 5
/** Fixed row height + gap so the scroll cap equals exactly VISIBLE_ROWS rows. */
const ROW_CLASS = 'h-9'
const LIST_GAP_CLASS = 'space-y-1.5'
const SCROLL_AREA_CLASS = `max-h-[204px] overflow-y-auto ${LIST_GAP_CLASS} pr-1 custom-scrollbar`

/**
 * Renders one filter group. Lists longer than {@link VISIBLE_ROWS} scroll inside
 * their own box, so a long Category/Brand/Collection list never stretches the
 * sidebar, never scrolls the page, and never moves the other groups.
 */
function FilterSection({
  group,
  options,
  selected,
  disabled,
  onToggle,
}: {
  group: ProductFilterGroup
  options: ProductFilterOption[]
  selected: string[]
  disabled: boolean
  onToggle: (group: ProductFilterGroup, value: string) => void
}) {
  if (options.length === 0) return null

  const isScrollable = options.length > VISIBLE_ROWS

  return (
    <div>
      <h3 className="mb-3 flex items-center justify-between gap-2 border-b border-outline-variant/30 pb-2 font-label-lg text-label-lg uppercase tracking-widest text-onyx-black">
        <span>{FILTER_GROUP_TITLES[group]}</span>
        {selected.length > 0 ? (
          <span className="rounded-full bg-champagne-gold px-2 py-0.5 text-[10px] font-bold text-pure-white">
            {selected.length}
          </span>
        ) : null}
      </h3>
      <ul className={isScrollable ? SCROLL_AREA_CLASS : LIST_GAP_CLASS}>
        {options.map((option) => {
          const isSelected = selected.includes(option.value)

          return (
            <li className={ROW_CLASS} key={option.value}>
              <label
                className={`flex h-full cursor-pointer items-center justify-between gap-2 rounded-xl border px-3 text-sm transition-colors ${
                  isSelected
                    ? 'border-champagne-gold bg-champagne-gold/10 font-medium text-onyx-black'
                    : 'border-transparent text-on-surface-variant hover:border-outline-variant/40 hover:bg-ivory-cream'
                } ${disabled ? 'cursor-wait opacity-60' : ''}`}
                title={option.label}
              >
                <span className="flex min-w-0 items-center gap-2.5">
                  <input
                    checked={isSelected}
                    className="h-4 w-4 shrink-0 accent-champagne-gold"
                    disabled={disabled}
                    onChange={() => onToggle(group, option.value)}
                    type="checkbox"
                  />
                  <span className="truncate">{option.label}</span>
                </span>
                <span className="shrink-0 text-xs text-on-surface-variant">{option.count}</span>
              </label>
            </li>
          )
        })}
      </ul>
      {isScrollable ? (
        <p className="mt-2 text-[10px] uppercase tracking-widest text-on-surface-variant">
          Scroll for {options.length - VISIBLE_ROWS} more
        </p>
      ) : null}
    </div>
  )
}

export function ProductFilters({
  options,
  selection,
  isLoadingOptions,
  isUpdating,
  onToggle,
  onClearAll,
}: ProductFiltersProps) {
  // Renders Category (from the database), Collection and Brand. Each list caps
  // itself at five rows and scrolls internally, so no section stretches the sidebar.
  const groups = useMemo(() => SIDEBAR_FILTER_GROUPS, [])

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between gap-2">
        <p className="flex items-center gap-2 font-label-sm text-label-sm uppercase tracking-widest text-onyx-black">
          <MaterialIcon className="text-champagne-gold" name="tune" />
          Refine
        </p>
        {isLoadingOptions ? (
          <span className="text-xs text-on-surface-variant">Updating…</span>
        ) : null}
      </div>

      {groups.map((group) => (
        <FilterSection
          disabled={isUpdating}
          group={group}
          key={group}
          onToggle={onToggle}
          options={options[group]}
          selected={selection[group]}
        />
      ))}

      {options.genders.length === 0 && options.brands.length === 0 && options.collections.length === 0 ? (
        <p className="rounded-xl border border-dashed border-outline-variant/50 px-3 py-4 text-center text-sm text-on-surface-variant">
          No filters match the current selection.
        </p>
      ) : null}

      <button
        className="w-full rounded-full border border-outline-variant/50 bg-pure-white px-4 py-3 font-label-sm text-label-sm uppercase tracking-widest text-onyx-black transition hover:border-champagne-gold disabled:cursor-not-allowed disabled:opacity-50"
        disabled={isUpdating}
        onClick={onClearAll}
        type="button"
      >
        Clear All Filters
      </button>
    </div>
  )
}
