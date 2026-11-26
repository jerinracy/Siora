import React from 'react'
import { TrendingUp, TrendingDown } from 'lucide-react'

export type StatCardVariant = 'purple' | 'blue' | 'peach' | 'green' | 'gold' | 'slate'

interface AdminStatCardProps {
  label: string
  value: string | number
  trend?: string
  icon?: React.ReactNode
  variant?: StatCardVariant
  onClick?: () => void
  className?: string
}

export function AdminStatCard({
  label,
  value,
  trend,
  icon,
  onClick,
  className = '',
}: AdminStatCardProps) {
  const renderTrend = () => {
    if (!trend) return null

    const isPositive = trend.startsWith('+')
    const isNegative = trend.startsWith('-')

    return (
      <span
        className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs font-medium tabular-nums ${
          isPositive
            ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
            : isNegative
              ? 'bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-300'
              : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
        }`}
      >
        {isPositive ? (
          <TrendingUp size={12} className="shrink-0" />
        ) : isNegative ? (
          <TrendingDown size={12} className="shrink-0" />
        ) : null}
        <span>{trend}</span>
      </span>
    )
  }

  return (
    <div
      onClick={onClick}
      className={`relative flex items-center justify-between rounded-xl border border-slate-200/90 bg-white p-5 shadow-xs transition-colors duration-150 hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700 ${
        onClick ? 'cursor-pointer' : ''
      } ${className}`}
    >
      <div className="flex flex-col gap-1.5 min-w-0 pr-3">
        <span className="truncate text-xs font-medium text-slate-500 dark:text-slate-400">
          {label}
        </span>
        <div className="flex items-baseline gap-2.5">
          <span
            className="truncate text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100 tabular-nums sm:text-[26px]"
            title={String(value)}
          >
            {value}
          </span>
          {renderTrend()}
        </div>
      </div>

      {icon ? (
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-slate-50 text-slate-500 border border-slate-100 dark:bg-slate-800/60 dark:text-slate-400 dark:border-slate-800">
          {React.isValidElement(icon)
            ? React.cloneElement(icon as React.ReactElement<{ className?: string }>, {
                className: `w-5 h-5 ${
                  (icon.props as { className?: string }).className || ''
                }`,
              })
            : icon}
        </div>
      ) : null}
    </div>
  )
}
