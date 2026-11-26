import { zodResolver } from '@hookform/resolvers/zod'
import { isAxiosError } from 'axios'
import { Suspense, useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom'
import type { Location } from 'react-router-dom'
import { z } from 'zod'
import { logoUrl } from '../constants/brand'
import { emptyHomePageContent } from '../constants/emptyHomePageContent'
import { MaterialIcon } from '../components/ui/MaterialIcon'
import { SocialIcon } from '../components/ui/SocialIcon'
import { PageSkeleton } from '../components/ui/Skeleton'
import { ProductSearchField } from '../components/search/ProductSearchField'
import { AuthService } from '../api/services/AuthService'
import { CategoryService } from '../api/services/CategoryService'
import { useAuth } from '../context/AuthContext'
import { useCart } from '../context/CartContext'
import { useFavorites } from '../context/FavoritesContext'
import { useHomePageContent } from '../context/HomePageContentContext'
import { useApiQuery } from '../hooks/useApiQuery'

const navItems = [
  { to: '/', label: 'Home' },
  {
    to: '/products',
    label: 'Siora Collection',
  },
  { to: '/products?sort=new', label: 'New Arrival' },
  { to: '/brands', label: 'Brands' },
] as const

function isNavItemActive(item: { to: string; label: string }, { pathname, search }: Location) {
  const { to, label } = item
  const [targetPath, targetQuery = ''] = to.split('?')

  if (targetPath === '/') {
    return pathname === '/'
  }

  if (pathname !== targetPath && !pathname.startsWith(`${targetPath}/`)) {
    return false
  }

  const currentParams = new URLSearchParams(search)
  const targetParams = new URLSearchParams(targetQuery)

  if (label === 'Brands') {
    return pathname === '/brands' || (pathname === '/products' && currentParams.has('brand'))
  }

  if (label === 'Siora Collection') {
    return pathname === '/products' && !currentParams.has('sort') && !currentParams.has('brand') && !currentParams.has('gender')
  }

  if (targetQuery) {
    for (const [key, value] of targetParams.entries()) {
      if (currentParams.get(key) !== value) {
        return false
      }
    }
    return true
  }

  return !currentParams.has('sort') && !currentParams.has('brand') && !currentParams.has('gender')
}

const loginSchema = z.object({
  email: z.string().email('Enter a valid email'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
})

type LoginValues = z.infer<typeof loginSchema>

const signUpSchema = z
  .object({
    firstName: z.string().min(1, 'Enter your first name'),
    lastName: z.string().min(1, 'Enter your last name'),
    email: z.string().email('Enter a valid email'),
    password: z.string().min(8, 'Password must be at least 8 characters'),
    confirmPassword: z.string().min(8, 'Confirm your password'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  })

type SignUpValues = z.infer<typeof signUpSchema>

const forgotPasswordSchema = z.object({
  email: z.string().min(1, 'Email is required').email('Enter a valid email'),
})

type ForgotPasswordValues = z.infer<typeof forgotPasswordSchema>

function PasswordInput({
  label,
  value,
  onChange,
  error,
  placeholder,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  error?: string
  placeholder?: string
}) {
  const [showPassword, setShowPassword] = useState(false)

  return (
    <label className="block">
      <span className="mb-2 block text-xs font-medium uppercase tracking-[0.22em] text-white/70">{label}</span>
      <div className="relative">
        <input
          className="w-full rounded-xl border border-white/10 bg-[#1b1b1b] px-4 py-3 pr-11 text-white outline-none transition focus:border-champagne-gold focus:ring-1 focus:ring-champagne-gold"
          placeholder={placeholder}
          type={showPassword ? 'text' : 'password'}
          value={value}
          onChange={(event) => onChange(event.target.value)}
        />
        <button
          aria-label={showPassword ? 'Hide password' : 'Show password'}
          className="absolute inset-y-0 right-3 flex items-center text-white/60 transition hover:text-white"
          onClick={() => setShowPassword((current) => !current)}
          type="button"
        >
          {showPassword ? <MaterialIcon name="visibility_off" className="text-[18px]" /> : <MaterialIcon name="visibility" className="text-[18px]" />}
        </button>
      </div>
      {error ? <span className="mt-1 block text-sm text-red-300">{error}</span> : null}
    </label>
  )
}

function AuthModal({ onClose, mode, onModeChange }: { onClose: () => void; mode: 'login' | 'signup'; onModeChange: (nextMode: 'login' | 'signup') => void }) {
  const { loginWithTokens } = useAuth()
  const [showForgotPassword, setShowForgotPassword] = useState(false)
  const [forgotPasswordSent, setForgotPasswordSent] = useState(false)
  const [authError, setAuthError] = useState<string | null>(null)
  const [authSuccess, setAuthSuccess] = useState<string | null>(null)
const [isForgotPasswordLoading, setIsForgotPasswordLoading] = useState(false)
const loginForm = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
  })
  const signUpForm = useForm<SignUpValues>({
    resolver: zodResolver(signUpSchema),
  })
  const forgotPasswordForm = useForm<ForgotPasswordValues>({
    resolver: zodResolver(forgotPasswordSchema),
  })

  const resetForgotPasswordFlow = () => {
    setShowForgotPassword(false)
    setForgotPasswordSent(false)
    forgotPasswordForm.reset()
  }

  const isLogin = mode === 'login'

  const handleModeChange = (nextMode: 'login' | 'signup') => {
    setAuthError(null)
    setAuthSuccess(null)
    onModeChange(nextMode)
  }

  return (
    <div className="fixed inset-0 z-[60] flex items-start justify-center overflow-y-auto bg-stone-900/60 px-4 py-6 backdrop-blur-[2px]">
      <div className="relative my-auto max-h-[calc(100vh-3rem)] w-full max-w-md overflow-y-auto rounded-modal border border-stone-700/60 bg-[#181715] p-6 shadow-2xl md:p-8">
        <button
          aria-label="Close auth modal"
          className="absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-control bg-white/5 text-lg text-white/70 transition hover:bg-white/10 hover:text-white"
          onClick={onClose}
          type="button"
        >
          ×
        </button>

        <div className="mb-6 text-center">
          <p className="text-xs font-medium uppercase tracking-[0.08em] text-[#d4af37]">Siora</p>
          <h2 className="mt-2 text-2xl font-medium text-white">
            {showForgotPassword
              ? forgotPasswordSent
                ? 'Email sent'
                : 'Reset password'
              : isLogin
                ? 'Welcome back'
                : 'Create account'}
          </h2>
        </div>

        {showForgotPassword ? (
          forgotPasswordSent ? (
            <div className="space-y-5 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-control bg-[#d4af37]/10">
                <MaterialIcon className="text-2xl text-[#d4af37]" name="mark_email_read" />
              </div>
              <div className="space-y-2">
                <p className="text-sm leading-relaxed text-white/80">
                  A password reset email has been sent to your email. Please check your inbox.
                </p>
                <p className="text-xs text-white/50">
                  Didn&apos;t receive it? Check your spam folder or try again with the correct email address.
                </p>
              </div>
              <button
                className="w-full rounded-control bg-[#d4af37] px-4 py-2.5 text-sm font-medium text-onyx-black transition hover:bg-[#e0be4d]"
                onClick={onClose}
                type="button"
              >
                Close
              </button>
            </div>
          ) : (
            <form
              className="space-y-5"
              onSubmit={forgotPasswordForm.handleSubmit(async (values) => {
                setAuthError(null)
                setIsForgotPasswordLoading(true)
                try {
                  await AuthService.forgotPassword(values.email)
                  setForgotPasswordSent(true)
                } catch {
                  setAuthError('Unable to send password reset email. Please try again.')
                } finally {
                  setIsForgotPasswordLoading(false)
                }
              })}
            >
              <label className="block">
                <span className="mb-2 block text-xs font-medium uppercase tracking-[0.22em] text-white/70">Email</span>
                <input
                  className="w-full rounded-xl border border-white/10 bg-[#1b1b1b] px-4 py-3 text-white outline-none transition focus:border-champagne-gold focus:ring-1 focus:ring-champagne-gold"
                  placeholder="Enter your email"
                  type="email"
                  {...forgotPasswordForm.register('email')}
                />
                {forgotPasswordForm.formState.errors.email ? (
                  <span className="mt-1 block text-sm text-red-300">{forgotPasswordForm.formState.errors.email.message}</span>
                ) : null}
              </label>

              {authError ? <p className="text-sm text-red-300">{authError}</p> : null}

              <div className="flex gap-3 pt-2">
                <button
                  className="flex-1 rounded-xl border border-white/10 bg-transparent px-4 py-3 text-sm font-medium uppercase tracking-[0.2em] text-white/80 transition hover:border-white/20 hover:text-white"
                  onClick={resetForgotPasswordFlow}
                  type="button"
                >
                  Cancel
                </button>
                <button
                  className="flex-1 rounded-xl bg-champagne-gold px-4 py-3 text-sm font-medium uppercase tracking-[0.2em] text-onyx-black transition hover:bg-[#d9ba78]"
                  disabled={isForgotPasswordLoading}
                  type="submit"
                >
                  {isForgotPasswordLoading ? 'Sending...' : 'Confirm'}
                </button>
              </div>
            </form>
          )
        ) : isLogin ? (
          <form
            className="space-y-5"
            onSubmit={loginForm.handleSubmit(async (values) => {
              setAuthError(null)
              setAuthSuccess(null)
              try {
                const response = await AuthService.login(values)
                loginWithTokens(response.user, response.accessToken, response.refreshToken)
                onClose()
              } catch {
                setAuthError('Invalid email or password')
              }
            })}
          >
            <label className="block">
              <span className="mb-2 block text-xs font-medium uppercase tracking-[0.22em] text-white/70">Email</span>
              <input
                className="w-full rounded-xl border border-white/10 bg-[#1b1b1b] px-4 py-3 text-white outline-none transition focus:border-champagne-gold focus:ring-1 focus:ring-champagne-gold"
                type="email"
                {...loginForm.register('email')}
              />
              {loginForm.formState.errors.email ? <span className="mt-1 block text-sm text-red-300">{loginForm.formState.errors.email.message}</span> : null}
            </label>

            <PasswordInput
              label="Password"
              value={loginForm.watch('password') ?? ''}
              onChange={(value) => loginForm.setValue('password', value, { shouldValidate: true })}
              error={loginForm.formState.errors.password?.message}
            />

            <div className="text-right">
              <button
                className="text-sm text-champagne-gold transition hover:text-white"
                onClick={() => {
                  setForgotPasswordSent(false)
                  forgotPasswordForm.reset()
                  setShowForgotPassword(true)
                }}
                type="button"
              >
                Forgot Password?
              </button>
            </div>

            {authError ? <p className="text-sm text-red-300">{authError}</p> : null}
            {authSuccess ? <p className="text-sm text-green-300">{authSuccess}</p> : null}

            <button
              className="w-full rounded-xl bg-champagne-gold px-5 py-3 text-sm font-medium uppercase tracking-[0.22em] text-onyx-black transition hover:bg-[#d9ba78]"
              type="submit"
            >
              Login
            </button>
          </form>
        ) : (
          <form
            className="space-y-5"
            onSubmit={signUpForm.handleSubmit(async (values) => {
              setAuthError(null)
              try {
                await AuthService.register({
                  email: values.email,
                  password: values.password,
                  firstName: values.firstName,
                  lastName: values.lastName,
                })
                signUpForm.reset()
                setAuthError(null)
                setAuthSuccess('Registration successful. Please log in.')
                onModeChange('login')
              } catch (error) {
                const detail = isAxiosError<{ detail?: string }>(error) ? error.response?.data?.detail : null
                setAuthError(detail || 'Unable to create account. Please try again.')
              }
            })}
          >
            <label className="block">
              <span className="mb-2 block text-xs font-medium uppercase tracking-[0.22em] text-white/70">First Name</span>
              <input
                className="w-full rounded-xl border border-white/10 bg-[#1b1b1b] px-4 py-3 text-white outline-none transition focus:border-champagne-gold focus:ring-1 focus:ring-champagne-gold"
                type="text"
                {...signUpForm.register('firstName')}
              />
              {signUpForm.formState.errors.firstName ? <span className="mt-1 block text-sm text-red-300">{signUpForm.formState.errors.firstName.message}</span> : null}
            </label>

            <label className="block">
              <span className="mb-2 block text-xs font-medium uppercase tracking-[0.22em] text-white/70">Last Name</span>
              <input
                className="w-full rounded-xl border border-white/10 bg-[#1b1b1b] px-4 py-3 text-white outline-none transition focus:border-champagne-gold focus:ring-1 focus:ring-champagne-gold"
                type="text"
                {...signUpForm.register('lastName')}
              />
              {signUpForm.formState.errors.lastName ? <span className="mt-1 block text-sm text-red-300">{signUpForm.formState.errors.lastName.message}</span> : null}
            </label>

            <label className="block">
              <span className="mb-2 block text-xs font-medium uppercase tracking-[0.22em] text-white/70">Email</span>
              <input
                className="w-full rounded-xl border border-white/10 bg-[#1b1b1b] px-4 py-3 text-white outline-none transition focus:border-champagne-gold focus:ring-1 focus:ring-champagne-gold"
                type="email"
                {...signUpForm.register('email')}
              />
              {signUpForm.formState.errors.email ? <span className="mt-1 block text-sm text-red-300">{signUpForm.formState.errors.email.message}</span> : null}
            </label>

            <PasswordInput
              label="Password"
              value={signUpForm.watch('password') ?? ''}
              onChange={(value) => signUpForm.setValue('password', value, { shouldValidate: true })}
              error={signUpForm.formState.errors.password?.message}
            />

            <PasswordInput
              label="Confirm Password"
              value={signUpForm.watch('confirmPassword') ?? ''}
              onChange={(value) => signUpForm.setValue('confirmPassword', value, { shouldValidate: true })}
              error={signUpForm.formState.errors.confirmPassword?.message}
            />

            {authError ? <p className="text-sm text-red-300">{authError}</p> : null}

            <button
              className="w-full rounded-xl bg-champagne-gold px-5 py-3 text-sm font-medium uppercase tracking-[0.22em] text-onyx-black transition hover:bg-[#d9ba78]"
              type="submit"
            >
              Sign Up
            </button>
          </form>
        )}

        {!showForgotPassword ? (
          <p className="mt-6 text-center text-sm text-white/70">
            {isLogin ? "Don't have an account?" : 'Already have an account?'}{' '}
            <button
              className="font-medium text-champagne-gold transition hover:text-white"
              onClick={() => handleModeChange(isLogin ? 'signup' : 'login')}
              type="button"
            >
              {isLogin ? 'Create Account' : 'Login'}
            </button>
          </p>
        ) : null}
      </div>
    </div>
  )
}

export function StorefrontHeader() {
  const location = useLocation()
  const navigate = useNavigate()
  const { isAuthenticated, logout, user } = useAuth()
  const { itemCount } = useCart()
  const { items: favoriteItems } = useFavorites()
  const [showSecondaryNav, setShowSecondaryNav] = useState(true)
  const [showUserMenu, setShowUserMenu] = useState(false)
  const [showAuthModal, setShowAuthModal] = useState(false)
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login')
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false)
  const [searchTerm, setSearchTerm] = useState('')
  const categoriesQuery = useApiQuery({
    queryKey: ['categories'],
    queryFn: () => CategoryService.getAll(),
  })
  const categories = categoriesQuery.data ?? []
  const categoryItems = categories.map((category) => ({
    id: category.id,
    label: category.name,
    to: `/products?category=${encodeURIComponent(category.slug)}`,
  }))

  useEffect(() => {
    const handleScroll = () => {
      setShowSecondaryNav(window.scrollY <= 24)
    }

    handleScroll()
    window.addEventListener('scroll', handleScroll, { passive: true })

    return () => {
      window.removeEventListener('scroll', handleScroll)
    }
  }, [])

  useEffect(() => {
    if (!mobileMenuOpen) return
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = previousOverflow
    }
  }, [mobileMenuOpen])

  const handleSearchSubmit = (term: string) => {
    const query = term.trim()
    if (!query) return
    // `q` is the real product search (name + description); `brand` only matched
    // brand slugs, so product names never resolved.
    navigate(`/products?q=${encodeURIComponent(query)}`)
    setMobileSearchOpen(false)
    setMobileMenuOpen(false)
  }

  return (
    <header className="fixed top-0 z-50 w-full border-b border-outline-variant/50 bg-pure-white shadow-sm">
      <div className="flex w-full flex-col">
        <div className="grid min-h-[68px] grid-cols-[auto_1fr_auto] items-center border-b border-[#d8d3c8] px-margin-mobile md:grid-cols-[1fr_auto_1fr] md:px-margin-desktop">
          {/* Desktop Search Bar */}
          <ProductSearchField
            className="hidden w-full max-w-[310px] rounded-full border border-[#d8d3c8] bg-pure-white px-4 py-2.5 shadow-[0_1px_0_rgba(17,17,17,0.04)] md:flex"
            inputClassName="ml-2 w-full border-none bg-transparent text-base font-normal text-[#2f2f2f] outline-none ring-0 placeholder:text-sm placeholder:font-normal placeholder:text-on-surface-variant/80 focus:border-none focus:outline-none focus:ring-0"
            onChange={setSearchTerm}
            onSearch={handleSearchSubmit}
            placeholder="Search for a scent..."
            value={searchTerm}
          />

          {/* Mobile Menu & Search Buttons */}
          <div className="flex items-center gap-0.5 md:hidden">
            <button
              className="flex h-10 w-10 items-center justify-center rounded-control text-onyx-black transition-colors hover:bg-stone-100"
              aria-label="Open navigation menu"
              onClick={() => setMobileMenuOpen(true)}
              type="button"
            >
              <MaterialIcon name="menu" className="text-[24px]" />
            </button>
            <button
              className="flex h-10 w-10 items-center justify-center rounded-control text-onyx-black transition-colors hover:bg-stone-100"
              aria-label="Toggle search bar"
              onClick={() => setMobileSearchOpen((prev) => !prev)}
              type="button"
            >
              <MaterialIcon name="search" className="text-[22px]" />
            </button>
          </div>

          {/* Logo */}
          <Link className="flex items-center justify-center justify-self-center" to="/">
            <img 
              alt="SIORA Logo" 
              className="h-auto w-[88px] object-contain sm:w-[100px] md:w-[120px]" 
              decoding="async"
              fetchPriority="high"
              height={340}
              src={logoUrl} 
              width={962}
            />
          </Link>

          {/* User / Bag / Wishlist Actions */}
          <div className="flex items-center justify-end gap-1 sm:gap-2 md:gap-4">
            {isAuthenticated ? (
              <>
                <Link className="relative flex h-10 w-10 items-center justify-center rounded-control transition-colors duration-150 hover:bg-stone-100 hover:text-champagne-gold" to="/favorites" aria-label="Wishlist">
                  <MaterialIcon name="favorite" className="text-[22px]" />
                  {favoriteItems.length > 0 ? (
                    <span className="absolute right-0.5 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-champagne-gold px-1 text-[10px] font-bold text-pure-white tabular-nums">
                      {favoriteItems.length}
                    </span>
                  ) : null}
                </Link>
                <Link className="relative flex h-10 w-10 items-center justify-center rounded-control transition-colors duration-150 hover:bg-stone-100 hover:text-champagne-gold" to="/cart" aria-label="Shopping bag">
                  <MaterialIcon name="shopping_bag" className="text-[22px]" />
                  {itemCount > 0 ? (
                    <span className="absolute right-0.5 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-champagne-gold px-1 text-[10px] font-bold text-pure-white tabular-nums">
                      {itemCount}
                    </span>
                  ) : null}
                </Link>
                <div className="relative flex items-center justify-end">
                  <button
                    aria-label="Profile menu"
                    className="relative flex h-10 w-10 items-center justify-center rounded-control transition-colors duration-150 hover:bg-stone-100 hover:text-champagne-gold"
                    onClick={() => setShowUserMenu((current) => !current)}
                    type="button"
                  >
                    <MaterialIcon name="person" className="text-[22px]" />
                  </button>

                  {showUserMenu ? (
                    <div className="absolute right-0 top-full z-50 mt-2 w-56 overflow-hidden rounded-card border border-stone-200 bg-pure-white shadow-md">
                      <div className="border-b border-stone-100 px-4 py-3">
                        <p className="text-sm font-medium text-onyx-black">{user?.name ?? 'Customer'}</p>
                        <p className="truncate text-xs text-on-surface-variant">{user?.email ?? 'customer@siora.com'}</p>
                      </div>
                      <div className="py-1.5">
                        <Link
                          className="flex min-h-[40px] items-center gap-3 px-4 py-2 text-sm text-on-surface-variant transition-colors hover:bg-stone-50 hover:text-onyx-black"
                          to="/profile"
                          onClick={() => setShowUserMenu(false)}
                        >
                          <MaterialIcon name="person" className="text-[18px]" />
                          <span>Profile</span>
                        </Link>
                        <Link
                          className="flex min-h-[40px] items-center gap-3 px-4 py-2 text-sm text-on-surface-variant transition-colors hover:bg-stone-50 hover:text-onyx-black"
                          to="/settings"
                          onClick={() => setShowUserMenu(false)}
                        >
                          <MaterialIcon name="settings" className="text-[18px]" />
                          <span>Settings</span>
                        </Link>
                        <button
                          className="flex min-h-[40px] w-full items-center gap-3 px-4 py-2 text-left text-sm text-on-surface-variant transition-colors hover:bg-stone-50 hover:text-onyx-black"
                          onClick={() => {
                            logout()
                            setShowUserMenu(false)
                          }}
                          type="button"
                        >
                          <MaterialIcon name="logout" className="text-[18px]" />
                          <span>Logout</span>
                        </button>
                      </div>
                    </div>
                  ) : null}
                </div>
              </>
            ) : (
              <div className="flex items-center gap-1 sm:gap-2">
                <Link className="relative flex h-10 w-10 items-center justify-center rounded-control transition-colors duration-150 hover:bg-stone-100 hover:text-champagne-gold" to="/favorites" aria-label="Wishlist">
                  <MaterialIcon name="favorite" className="text-[22px]" />
                  {favoriteItems.length > 0 ? (
                    <span className="absolute right-0.5 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-champagne-gold px-1 text-[10px] font-bold text-pure-white tabular-nums">
                      {favoriteItems.length}
                    </span>
                  ) : null}
                </Link>
                <Link className="relative flex h-10 w-10 items-center justify-center rounded-control transition-colors duration-150 hover:bg-stone-100 hover:text-champagne-gold" to="/cart" aria-label="Shopping bag">
                  <MaterialIcon name="shopping_bag" className="text-[22px]" />
                  {itemCount > 0 ? (
                    <span className="absolute right-0.5 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-champagne-gold px-1 text-[10px] font-bold text-pure-white tabular-nums">
                      {itemCount}
                    </span>
                  ) : null}
                </Link>
                <button
                  className="ml-1 rounded-control border border-stone-200 px-3 py-2 text-xs font-medium text-onyx-black transition-colors duration-150 hover:border-stone-400 sm:px-4"
                  onClick={() => {
                    setAuthMode('login')
                    setShowAuthModal(true)
                  }}
                  type="button"
                >
                  Login
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Mobile Search Expandable Bar */}
        {mobileSearchOpen ? (
          <div className="border-b border-[#d8d3c8] bg-ivory-cream/70 px-margin-mobile py-2.5 md:hidden">
            <div className="flex items-center gap-2">
              <ProductSearchField
                autoFocus
                className="flex-1 rounded-control border border-stone-200 bg-pure-white px-3.5 py-2.5 shadow-2xs"
                iconClassName="shrink-0 text-[18px] text-onyx-black/70"
                inputClassName="ml-2 w-full border-none bg-transparent text-sm text-[#2f2f2f] outline-none ring-0 placeholder:text-xs placeholder:text-on-surface-variant/80"
                onChange={setSearchTerm}
                onSearch={handleSearchSubmit}
                placeholder="Search fragrances or brands"
                value={searchTerm}
              />
              <button
                type="button"
                aria-label="Close search"
                onClick={() => setMobileSearchOpen(false)}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-control text-on-surface-variant transition-colors hover:bg-stone-200/60"
              >
                <MaterialIcon name="close" className="text-[20px]" />
              </button>
            </div>
          </div>
        ) : null}

        {/* Desktop Secondary Navigation Bar */}
        <nav
          className={`hidden items-center justify-center border-b border-[#d8d3c8] bg-pure-white transition-all duration-300 ease-in-out md:flex ${
            showSecondaryNav
              ? 'max-h-24 overflow-visible opacity-100 py-3'
              : 'max-h-0 overflow-hidden border-transparent opacity-0 py-0'
          }`}
        >
          <ul className="flex gap-11">
            {navItems.map((item) => {
              const active = isNavItemActive(item, location)
              const hasChildren = item.label === 'Siora Collection'

              return (
                <li className="group relative" key={item.label}>
                  <Link
                    className={`flex items-center gap-1.5 border-b-2 pb-1.5 text-xs font-medium uppercase tracking-[0.04em] transition-colors duration-150 ${
                      active
                        ? 'border-champagne-gold text-onyx-black'
                        : 'border-transparent text-stone-600 hover:border-stone-400 hover:text-onyx-black'
                    }`}
                    to={item.to}
                  >
                    <span>{item.label}</span>
                    {hasChildren ? <MaterialIcon name="expand_more" className="text-[16px]" /> : null}
                  </Link>
                  {hasChildren ? (
                    <div className="invisible pointer-events-none absolute left-0 top-full z-20 pt-2 opacity-0 transition-opacity duration-150 group-hover:visible group-hover:pointer-events-auto group-hover:opacity-100 group-focus-within:visible group-focus-within:pointer-events-auto group-focus-within:opacity-100">
                      <div className="w-52 rounded-card border border-stone-200 bg-white p-2 shadow-md">
                        {categoriesQuery.isLoading ? <p className="px-3 py-2 text-xs text-stone-500">Loading categories...</p> : null}
                        {categoriesQuery.isError ? <p className="px-3 py-2 text-xs text-red-600">Unable to load categories.</p> : null}
                        {!categoriesQuery.isLoading && !categoriesQuery.isError && categoryItems.length === 0 ? <p className="px-3 py-2 text-xs text-stone-500">No categories available.</p> : null}
                        {categoryItems.map((child) => (
                          <Link
                            className="group/item flex items-center justify-between rounded-control px-3 py-2 text-xs font-medium uppercase tracking-[0.03em] text-stone-700 transition-colors hover:bg-stone-50 hover:text-onyx-black"
                            key={child.id}
                            to={child.to}
                          >
                            <span>{child.label}</span>
                            <MaterialIcon name="arrow_forward" className="text-[14px] opacity-0 transition-opacity duration-150 group-hover/item:opacity-100" />
                          </Link>
                        ))}
                      </div>
                    </div>
                  ) : null}
                </li>
              )
            })}
          </ul>
        </nav>
      </div>

      {/* Mobile Slide-Out Navigation Drawer */}
      <div className={`fixed inset-0 z-50 md:hidden ${mobileMenuOpen ? 'pointer-events-auto' : 'pointer-events-none'}`}>
        <div
          className={`absolute inset-0 bg-onyx-black/60 backdrop-blur-sm transition-opacity duration-300 ${
            mobileMenuOpen ? 'opacity-100' : 'opacity-0'
          }`}
          onClick={() => setMobileMenuOpen(false)}
        />
        <aside
          className={`absolute inset-y-0 left-0 flex h-[100dvh] w-[85vw] max-w-xs flex-col bg-[#fffdfa] shadow-2xl transition-transform duration-300 ease-siora ${
            mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          <div className="flex items-center justify-between border-b border-[#e7ddcf] px-5 py-4">
            <Link to="/" onClick={() => setMobileMenuOpen(false)}>
              <img
                alt="SIORA Logo"
                className="h-7 w-auto object-contain"
                decoding="async"
                height={340}
                src={logoUrl}
                width={962}
              />
            </Link>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="flex h-10 w-10 items-center justify-center rounded-control text-onyx-black/70 transition-colors hover:bg-stone-100 hover:text-onyx-black"
              aria-label="Close menu"
            >
              <MaterialIcon name="close" />
            </button>
          </div>

          <div className="flex-1 space-y-5 overflow-y-auto overscroll-contain p-4 custom-scrollbar">
            {/* Search in Drawer */}
            <ProductSearchField
              className="rounded-control border border-stone-200 bg-pure-white px-3.5 py-2.5 shadow-2xs"
              enabled={mobileMenuOpen}
              iconClassName="shrink-0 text-[18px] text-onyx-black/60"
              inputClassName="ml-2 w-full bg-transparent text-sm text-onyx-black outline-none placeholder:text-on-surface-variant/70"
              onChange={setSearchTerm}
              onNavigate={() => setMobileMenuOpen(false)}
              onSearch={handleSearchSubmit}
              placeholder="Search fragrances"
              value={searchTerm}
            />

            {/* Navigation Links */}
            <nav className="space-y-1">
              {navItems.map((item) => {
                const active = isNavItemActive(item, location)
                const hasChildren = item.label === 'Siora Collection'

                return (
                  <div key={item.label} className="space-y-1">
                    <Link
                      to={item.to}
                      onClick={() => setMobileMenuOpen(false)}
                      className={`flex min-h-[44px] items-center justify-between rounded-control px-3.5 py-2.5 text-sm font-medium transition-colors ${
                        active
                          ? 'bg-champagne-gold/15 text-onyx-black'
                          : 'text-on-surface-variant hover:bg-stone-100/70 hover:text-onyx-black'
                      }`}
                    >
                      <span>{item.label}</span>
                      <MaterialIcon name="chevron_right" className="text-[18px] opacity-50" />
                    </Link>
                    {hasChildren ? (
                      <div className="ml-3 space-y-0.5 border-l border-[#e7ddcf] pl-3">
                        {categoriesQuery.isLoading ? <p className="px-3 py-2 text-xs text-on-surface-variant">Loading categories...</p> : null}
                        {categoriesQuery.isError ? <p className="px-3 py-2 text-xs text-red-600">Unable to load categories.</p> : null}
                        {!categoriesQuery.isLoading && !categoriesQuery.isError && categoryItems.length === 0 ? <p className="px-3 py-2 text-xs text-on-surface-variant">No categories available.</p> : null}
                        {categoryItems.map((child) => (
                          <Link
                            key={child.id}
                            to={child.to}
                            onClick={() => setMobileMenuOpen(false)}
                            className="flex min-h-[40px] items-center justify-between rounded-control px-3 py-2 text-xs font-medium text-on-surface-variant transition-colors hover:bg-stone-100/70 hover:text-onyx-black"
                          >
                            <span>{child.label}</span>
                          </Link>
                        ))}
                      </div>
                    ) : null}
                  </div>
                )
              })}
            </nav>
          </div>

          {/* Drawer Bottom Actions */}
          <div className="border-t border-[#e7ddcf] bg-[#faf6ef] p-4">
            {isAuthenticated ? (
              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-control bg-champagne-gold text-sm font-medium text-pure-white">
                    {user?.name?.[0] ?? 'C'}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-onyx-black">{user?.name ?? 'Customer'}</p>
                    <p className="truncate text-xs text-on-surface-variant">{user?.email}</p>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <Link
                    to="/settings"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-control border border-[#d8d3c8] bg-pure-white py-2 text-xs font-medium text-onyx-black transition-colors hover:bg-stone-50"
                  >
                    <MaterialIcon name="settings" className="text-[16px]" />
                    Settings
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      logout()
                      setMobileMenuOpen(false)
                    }}
                    className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-control border border-red-200 bg-pure-white py-2 text-xs font-medium text-red-600 transition-colors hover:bg-red-50"
                  >
                    <MaterialIcon name="logout" className="text-[16px]" />
                    Logout
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false)
                  setAuthMode('login')
                  setShowAuthModal(true)
                }}
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-control bg-onyx-black py-2.5 text-sm font-medium text-pure-white transition-colors hover:bg-stone-800"
              >
                <MaterialIcon name="login" className="text-[18px]" />
                Login / Sign up
              </button>
            )}
          </div>
        </aside>
      </div>

      {showAuthModal ? <AuthModal mode={authMode} onClose={() => setShowAuthModal(false)} onModeChange={setAuthMode} /> : null}
    </header>
  )
}

export function StorefrontLayout() {
  const { content } = useHomePageContent()
  const footer = content?.footer?.brandTitle ? content.footer : emptyHomePageContent.footer
  const footerSections = footer.sections && footer.sections.length > 0 ? footer.sections : emptyHomePageContent.footer.sections
  const location = useLocation()

  return (
    <div className="min-h-screen bg-ivory-cream text-onyx-black">
      <StorefrontHeader />
      <div className="pt-[68px] md:pt-[120px]" key={location.pathname}>
        <Suspense fallback={<PageSkeleton />}>
          <div className="siora-page-enter">
            <Outlet />
          </div>
        </Suspense>
      </div>

      <footer className="mt-10 border-t border-white/10 bg-[#0f0f0f] text-white">
        <div className="mx-auto flex max-w-7xl flex-col gap-8 px-margin-mobile py-10 md:px-margin-desktop lg:flex-row lg:justify-between">
          <div className="max-w-md space-y-3">
            <h3 className="text-sm font-medium uppercase tracking-[0.08em] text-white/90">
              {footer.brandTitle}
            </h3>
            <p className="text-sm leading-7 text-white/70">
              {footer.description}
            </p>
            <div className="flex items-center gap-3 pt-2">
              {footer.socialLinks.map((link) => (
                <a
                  key={link.id}
                  aria-label={link.platform}
                  className="flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-white/5 transition hover:bg-white/10"
                  href={link.url}
                  rel="noreferrer"
                  target={link.url.startsWith('http') ? '_blank' : undefined}
                >
                  <SocialIcon icon={link.icon} platform={link.platform} className="text-white" size={20} />
                </a>
              ))}
            </div>
          </div>

          <div className="grid gap-8 sm:grid-cols-2 lg:min-w-[420px] lg:grid-cols-2">
            {footerSections.map((section) => (
              <div key={section.id}>
                <h4 className="mb-3 text-sm font-semibold uppercase tracking-[0.24em] text-white/90">
                  {section.title}
                </h4>
                <ul className="space-y-2 text-sm text-white/70">
                  {section.links.map((link) => (
                    <li key={link.id}>
                      {link.url.startsWith('http') ? (
                        <a className="transition hover:text-white" href={link.url} rel="noreferrer" target="_blank">
                          {link.label}
                        </a>
                      ) : (
                        <Link className="transition hover:text-white" to={link.url}>
                          {link.label}
                        </Link>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        <div className="border-t border-white/10 px-margin-mobile py-6 text-sm text-white/60 md:px-margin-desktop">
          <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 text-center sm:flex-row sm:text-left">
            <div>
              <p>{footer.copyright || emptyHomePageContent.footer.copyright}</p>
              <p className="mt-1 text-xs text-white/40">
                100% Genuine Imported Perfumes · Hand-Inspected & Certified
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-4 text-xs tracking-wider text-white/60">
              <Link to="/privacy-policy" className="transition hover:text-white">
                Privacy Policy
              </Link>
              <span>·</span>
              <Link to="/terms" className="transition hover:text-white">
                Terms of Service
              </Link>
              <span>·</span>
              <Link to="/refund-policy" className="transition hover:text-white">
                Refunds & Exchanges
              </Link>
              <span>·</span>
              <Link to="/shipping-policy" className="transition hover:text-white">
                Shipping Policy
              </Link>
            </div>
          </div>
        </div>
      </footer>
    </div>
  )
}
