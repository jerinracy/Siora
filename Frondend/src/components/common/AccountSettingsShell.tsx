import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { MaterialIcon } from '../ui/MaterialIcon'
import { HISTORY_MENU_ID, SETTINGS_TABS, type SettingsTab } from '../../hooks/useAccountSettings'

/**
 * Shared chrome for every customer account page.
 *
 * The settings header, the sidebar and the content frame are defined once here
 * so /settings, /settings/history and /settings/history/:orderId all sit in the
 * same shell. `activeSection` drives the highlight, which lets the History entry
 * stay selected while one of its orders is open.
 */

const MENU_ITEM_CLASS =
  'flex min-h-[44px] flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-control px-3.5 py-2.5 text-center text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-champagne-gold/70 focus-visible:ring-offset-2 sm:text-sm lg:justify-start lg:text-left'
const MENU_ITEM_ACTIVE_CLASS = 'bg-onyx-black text-pure-white shadow-xs'
const MENU_ITEM_IDLE_CLASS = 'text-on-surface-variant hover:bg-[#f2e6d8] hover:text-onyx-black'

interface AccountSettingsShellProps {
  activeSection: SettingsTab | typeof HISTORY_MENU_ID
  /** Rendered for the Profile / Security / Address Book entries. */
  onSelectTab: (tab: SettingsTab) => void
  title?: string
  description?: string
  /** Breadcrumb trail above the title; the last entry is the current page. */
  trail?: string[]
  children: ReactNode
}

export function AccountSettingsShell({
  activeSection,
  onSelectTab,
  title,
  description,
  trail,
  children,
}: AccountSettingsShellProps) {
  const crumbs = trail ?? (title ? ['Home', 'Settings', title] : ['Home', 'Settings'])

  return (
    <main className="mx-auto max-w-container-max px-margin-mobile pb-16 pt-4 md:px-margin-desktop md:pb-section-gap md:pt-6">
      <nav className="mb-5 flex flex-wrap" aria-label="Breadcrumb">
        <ol className="flex flex-wrap items-center space-x-2">
          {crumbs.map((crumb, index) => {
            const isLast = index === crumbs.length - 1
            return (
              <li
                key={crumb}
                className={`text-xs font-medium ${
                  isLast
                    ? 'text-onyx-black'
                    : 'text-on-surface-variant'
                }`}
              >
                {index > 0 ? <span className="mr-2">/</span> : null}
                {crumb}
              </li>
            )
          })}
        </ol>
      </nav>

      <div className="grid gap-5 lg:grid-cols-[260px_1fr] lg:gap-8">
        <aside className="rounded-panel border border-[#d8d3c8] bg-pure-white p-2 shadow-siora sm:p-3">
          <nav aria-label="Account settings" className="flex flex-row gap-1.5 overflow-x-auto pb-1 custom-scrollbar lg:flex-col lg:space-y-1 lg:gap-0 lg:pb-0">
            {SETTINGS_TABS.map((item) => {
              const isActive = activeSection === item.id

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  className={`${MENU_ITEM_CLASS} ${
                    isActive ? MENU_ITEM_ACTIVE_CLASS : MENU_ITEM_IDLE_CLASS
                  }`}
                >
                  {item.label}
                </button>
              )
            })}

            <Link
              to="/settings/history"
              aria-current={activeSection === HISTORY_MENU_ID ? 'page' : undefined}
              className={`${MENU_ITEM_CLASS} ${
                activeSection === HISTORY_MENU_ID ? MENU_ITEM_ACTIVE_CLASS : MENU_ITEM_IDLE_CLASS
              }`}
            >
              <MaterialIcon name="history" className="text-[16px]" />
              History
            </Link>
          </nav>
        </aside>

        <section className="rounded-panel border border-[#d8d3c8] bg-pure-white p-4 shadow-siora sm:p-6 md:p-8">
          {children}
        </section>
      </div>
    </main>
  )
}