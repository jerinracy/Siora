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
  'flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-2xl px-4 py-3 text-center text-xs font-medium uppercase tracking-[0.15em] transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-champagne-gold/70 focus-visible:ring-offset-2 sm:text-sm lg:justify-start lg:text-left'
const MENU_ITEM_ACTIVE_CLASS = 'bg-onyx-black text-pure-white shadow-md'
const MENU_ITEM_IDLE_CLASS = 'text-on-surface-variant hover:bg-[#f2e6d8] hover:text-onyx-black'

interface AccountSettingsShellProps {
  activeSection: SettingsTab | typeof HISTORY_MENU_ID
  /** Rendered for the Profile / Security / Address Book entries. */
  onSelectTab: (tab: SettingsTab) => void
  title: string
  description: string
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
  const crumbs = trail ?? ['Home', 'Settings', title]

  return (
    <main className="mx-auto max-w-container-max px-margin-mobile pb-section-gap pt-4 md:px-margin-desktop md:pt-6">
      <div className="mb-8 border-b border-outline-variant/30 pb-6">
        <nav className="mb-4 flex flex-wrap" aria-label="Breadcrumb">
          <ol className="flex flex-wrap items-center space-x-2">
            {crumbs.map((crumb, index) => {
              const isLast = index === crumbs.length - 1
              return (
                <li
                  key={crumb}
                  className={`font-label-sm text-label-sm uppercase tracking-widest ${
                    isLast
                      ? 'font-semibold text-onyx-black'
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
        <h1 className="font-headline-lg text-2xl text-onyx-black md:text-headline-lg">{title}</h1>
        <p className="mt-2 font-body-md text-body-md text-on-surface-variant">{description}</p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[260px_1fr] lg:gap-8">
        <aside className="rounded-[28px] border border-[#d8d3c8] bg-pure-white p-2.5 shadow-siora sm:p-4">
          <nav aria-label="Account settings" className="flex flex-row gap-2 overflow-x-auto pb-1 custom-scrollbar lg:flex-col lg:space-y-1.5 lg:gap-0 lg:pb-0">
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

        <section className="rounded-[28px] border border-[#d8d3c8] bg-pure-white p-5 shadow-siora sm:p-6 md:p-8">
          {children}
        </section>
      </div>
    </main>
  )
}