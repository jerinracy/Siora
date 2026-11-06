import React from 'react'

interface AdminPageHeaderProps {
  title: string
  subtitle?: string // deprecated, ignored per user instruction
  eyebrow?: string
  children?: React.ReactNode
  className?: string
}

export function AdminPageHeader({
  title,
  eyebrow,
  children,
  className = '',
}: AdminPageHeaderProps) {
  return (
    <div
      className={`flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between ${className}`}
    >
      <div>
        {eyebrow ? (
          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-champagne-gold">
            {eyebrow}
          </p>
        ) : null}
        <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100 sm:text-2xl">
          {title}
        </h1>
      </div>
      {children ? (
        <div className="flex flex-wrap items-center gap-2.5">{children}</div>
      ) : null}
    </div>
  )
}
