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

const VARIANT_CONFIG: Record<
  StatCardVariant,
  {
    cardBg: string
    darkCardBg: string
    borderColor: string
    darkBorderColor: string
    labelColor: string
    valueColor: string
    iconColor: string
  }
> = {
  purple: {
    cardBg: 'bg-[#F2EDFE]',
    darkCardBg: 'dark:bg-purple-950/30',
    borderColor: 'border-purple-200/70',
    darkBorderColor: 'dark:border-purple-900/40',
    labelColor: 'text-purple-900/70 dark:text-purple-300',
    valueColor: 'text-purple-950 dark:text-purple-50',
    iconColor: 'text-[#8B5CF6] dark:text-[#A78BFA]',
  },
  blue: {
    cardBg: 'bg-[#E7F4FE]',
    darkCardBg: 'dark:bg-sky-950/30',
    borderColor: 'border-sky-200/70',
    darkBorderColor: 'dark:border-sky-900/40',
    labelColor: 'text-sky-900/70 dark:text-sky-300',
    valueColor: 'text-sky-950 dark:text-sky-50',
    iconColor: 'text-[#0284C7] dark:text-[#38BDF8]',
  },
  peach: {
    cardBg: 'bg-[#FEF0EA]',
    darkCardBg: 'dark:bg-orange-950/30',
    borderColor: 'border-orange-200/70',
    darkBorderColor: 'dark:border-orange-900/40',
    labelColor: 'text-orange-900/70 dark:text-orange-300',
    valueColor: 'text-orange-950 dark:text-orange-50',
    iconColor: 'text-[#EA580C] dark:text-[#FB923C]',
  },
  green: {
    cardBg: 'bg-[#EAF7EE]',
    darkCardBg: 'dark:bg-emerald-950/30',
    borderColor: 'border-emerald-200/70',
    darkBorderColor: 'dark:border-emerald-900/40',
    labelColor: 'text-emerald-900/70 dark:text-emerald-300',
    valueColor: 'text-emerald-950 dark:text-emerald-50',
    iconColor: 'text-[#16A34A] dark:text-[#4ADE80]',
  },
  gold: {
    cardBg: 'bg-[#FFF9EC]',
    darkCardBg: 'dark:bg-amber-950/30',
    borderColor: 'border-amber-200/70',
    darkBorderColor: 'dark:border-amber-900/40',
    labelColor: 'text-amber-900/70 dark:text-amber-300',
    valueColor: 'text-amber-950 dark:text-amber-50',
    iconColor: 'text-[#C9A24B] dark:text-[#FCD34D]',
  },
  slate: {
    cardBg: 'bg-white',
    darkCardBg: 'dark:bg-slate-900',
    borderColor: 'border-slate-200/80',
    darkBorderColor: 'dark:border-slate-800',
    labelColor: 'text-slate-500 dark:text-slate-400',
    valueColor: 'text-slate-900 dark:text-slate-100',
    iconColor: 'text-slate-600 dark:text-slate-300',
  },
}

export function AdminStatCard({
  label,
  value,
  trend,
  icon,
  variant = 'slate',
  onClick,
  className = '',
}: AdminStatCardProps) {
  const styles = VARIANT_CONFIG[variant] || VARIANT_CONFIG.slate

  const renderTrend = () => {
    if (!trend) return null

    const isPositive = trend.startsWith('+')
    const isNegative = trend.startsWith('-')

    return (
      <span
        className={`inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[11px] font-semibold tracking-tight ${
          isPositive
            ? 'bg-emerald-500/15 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300'
            : isNegative
              ? 'bg-red-500/15 text-red-700 dark:bg-red-500/20 dark:text-red-300'
              : 'bg-black/5 text-slate-700 dark:bg-white/10 dark:text-slate-300'
        }`}
      >
        {isPositive ? (
          <TrendingUp size={11} className="shrink-0" />
        ) : isNegative ? (
          <TrendingDown size={11} className="shrink-0" />
        ) : null}
        <span>{trend}</span>
      </span>
    )
  }

  return (
    <div
      onClick={onClick}
      className={`relative flex items-center justify-between rounded-xl border p-4 shadow-xs transition-all duration-150 hover:shadow-sm ${
        styles.cardBg
      } ${styles.darkCardBg} ${styles.borderColor} ${styles.darkBorderColor} ${
        onClick ? 'cursor-pointer' : ''
      } ${className}`}
    >
      <div className="flex flex-col gap-1 min-w-0 pr-2">
        <span className={`truncate text-xs font-medium ${styles.labelColor}`}>
          {label}
        </span>
        <div className="flex items-baseline gap-2">
          <span
            className={`truncate text-2xl font-bold tracking-tight sm:text-[26px] ${styles.valueColor}`}
            title={String(value)}
          >
            {value}
          </span>
          {renderTrend()}
        </div>
      </div>

      {icon ? (
        <div className={`shrink-0 ${styles.iconColor}`}>
          {React.isValidElement(icon)
            ? React.cloneElement(icon as React.ReactElement<{ className?: string }>, {
                className: `w-7 h-7 sm:w-8 sm:h-8 ${
                  (icon.props as { className?: string }).className || ''
                }`,
              })
            : icon}
        </div>
      ) : null}
    </div>
  )
}
