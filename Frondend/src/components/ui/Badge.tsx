import { HTMLAttributes, PropsWithChildren } from 'react'

type BadgeVariant = 'default' | 'success' | 'warning' | 'danger' | 'info' | 'secondary'

const badgeStyles: Record<BadgeVariant, string> = {
  default: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200',
  success: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-200/20 dark:text-emerald-300',
  warning: 'bg-amber-100 text-amber-800 dark:bg-amber-200/20 dark:text-amber-300',
  danger: 'bg-red-100 text-red-700 dark:bg-red-200/20 dark:text-red-300',
  info: 'bg-sky-100 text-sky-700 dark:bg-sky-200/20 dark:text-sky-300',
  secondary: 'bg-slate-200 text-slate-800 dark:bg-slate-700 dark:text-slate-200',
}

interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant
}

export function Badge({ variant = 'default', className = '', children, ...props }: PropsWithChildren<BadgeProps>) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.2em] ${badgeStyles[variant]} ${className}`}
      {...props}
    >
      {children}
    </span>
  )
}
