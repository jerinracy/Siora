import { ButtonHTMLAttributes, PropsWithChildren } from 'react'

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger'

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant
}

const variants: Record<ButtonVariant, string> = {
  primary: 'bg-onyx-black text-pure-white hover:bg-stone-800 shadow-xs focus-visible:ring-stone-900/30',
  secondary: 'border border-stone-200 bg-pure-white text-stone-900 hover:bg-stone-50 hover:border-stone-300 focus-visible:ring-stone-400/30',
  ghost: 'text-stone-600 hover:text-stone-900 hover:bg-stone-100/70',
  danger:
    'border border-red-200 bg-pure-white text-red-700 hover:border-red-300 hover:bg-red-50 focus-visible:ring-red-300',
}

export function Button({
  variant = 'primary',
  className = '',
  children,
  ...props
}: PropsWithChildren<ButtonProps>) {
  return (
    <button
      className={`inline-flex items-center justify-center gap-2 rounded-control px-4 py-2.5 text-sm font-medium transition-colors duration-150 ease-siora active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 disabled:active:scale-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-1 ${variants[variant]} ${className}`}
      {...props}
    >
      {children}
    </button>
  )
}
