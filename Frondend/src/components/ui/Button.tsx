import { ButtonHTMLAttributes, PropsWithChildren } from 'react'

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger'

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant
}

const variants: Record<ButtonVariant, string> = {
  primary: 'bg-champagne-gold text-pure-white hover:bg-onyx-black',
  secondary: 'border border-outline-variant text-onyx-black hover:border-champagne-gold',
  ghost: 'text-on-surface-variant hover:text-onyx-black',
  // Destructive but quiet: a red outline, not a filled red block, so it reads as
  // serious without shouting over the information around it.
  danger:
    'border border-red-200 bg-pure-white text-red-700 transition-colors hover:border-red-400 hover:bg-red-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-300 focus-visible:ring-offset-2',
}

export function Button({
  variant = 'primary',
  className = '',
  children,
  ...props
}: PropsWithChildren<ButtonProps>) {
  return (
    <button
      className={`inline-flex items-center justify-center gap-2 px-6 py-3 font-label-lg text-label-lg uppercase tracking-widest transition-all duration-300 disabled:cursor-not-allowed disabled:opacity-50 ${variants[variant]} ${className}`}
      {...props}
    >
      {children}
    </button>
  )
}
