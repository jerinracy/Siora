import { zodResolver } from '@hookform/resolvers/zod'
import { isAxiosError } from 'axios'
import { Suspense, useEffect, useRef, useState } from 'react'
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
import { AISupportWidget } from '../components/support/AISupportWidget'
import { AuthService } from '../api/services/AuthService'
import { CategoryService } from '../api/services/CategoryService'
import { useAuth } from '../context/AuthContext'
import { useCart } from '../context/CartContext'
import { useFavorites } from '../context/FavoritesContext'
import { useHomePageContent } from '../context/HomePageContentContext'
import { useApiQuery } from '../hooks/useApiQuery'
import { isDemoSession } from '../api/demo'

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
    <div className="fixed inset-0 z-[60] flex items-start justify-center overflow-y-auto bg-[#111111]/70 px-4 py-6 backdrop-blur-[2px]">
      <div className="relative my-auto max-h-[calc(100vh-3rem)] w-full max-w-md overflow-y-auto rounded-[28px] border border-white/10 bg-[#2b2b2b] p-7 shadow-[0_30px_80px_rgba(0,0,0,0.45)] md:p-8">
        <button
          aria-label="Close auth modal"
          className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full bg-white/5 text-lg text-white/80 transition hover:bg-white/10 hover:text-white"
          onClick={onClose}
          type="button"
        >
          ×
        </button>

        <div className="mb-7 text-center">
          <p className="text-xs font-medium uppercase tracking-[0.38em] text-champagne-gold">Siora</p>
          <h2 className="mt-3 text-3xl font-semibold text-white">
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
            <div className="space-y-6 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-champagne-gold/10">
                <MaterialIcon className="text-3xl text-champagne-gold" name="mark_email_read" />
              </div>
              <div className="space-y-3">
                <p className="text-sm leading-relaxed text-white/70">
                  An password reset email is send to you email. Check inbox.
                </p>
                <p className="text-xs text-white/50">
                  Didn&apos;t receive it? Check your spam folder or try again with the correct email address.
                </p>
              </div>
              <button
                className="w-full rounded-xl bg-champagne-gold px-4 py-3 text-sm font-medium uppercase tracking-[0.2em] text-onyx-black transition hover:bg-[#d9ba78]"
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
  const [mobileCategoriesOpen, setMobileCategoriesOpen] = useState(false)
  const [searchTerm, setSearchTerm] = useState('')
  const userMenuRef = useRef<HTMLDivElement>(null)
  const demoMode = isDemoSession()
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

  // Close menus on route change
  useEffect(() => {
    setMobileMenuOpen(false)
    setMobileSearchOpen(false)
    setShowUserMenu(false)
  }, [location.pathname, location.search])

  // Lock background scroll and allow Escape to close mobile drawer
  useEffect(() => {
    if (!mobileMenuOpen) return
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMobileMenuOpen(false)
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [mobileMenuOpen])

  // Close user profile dropdown on outside click or Escape
  useEffect(() => {
    if (!showUserMenu) return
    const handlePointerDown = (event: MouseEvent) => {
      if (!userMenuRef.current?.contains(event.target as Node)) {
        setShowUserMenu(false)
      }
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setShowUserMenu(false)
    }
    document.addEventListener('mousedown', handlePointerDown)
    window.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handlePointerDown)
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [showUserMenu])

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
        <div className="grid min-h-[60px] grid-cols-[1fr_auto_1fr] items-center gap-2 border-b border-[#d8d3c8] px-3 sm:min-h-[64px] sm:px-margin-mobile md:min-h-[68px] md:px-margin-desktop">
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
          <div className="flex items-center gap-0.5 sm:gap-1 md:hidden">
            <button
              className="flex h-9 w-9 items-center justify-center rounded-full text-onyx-black transition hover:bg-ivory-cream sm:h-10 sm:w-10"
              aria-label="Open navigation menu"
              aria-expanded={mobileMenuOpen}
              onClick={() => {
                setMobileSearchOpen(false)
                setMobileMenuOpen(true)
              }}
              type="button"
            >
              <MaterialIcon name="menu" className="text-[22px] sm:text-[24px]" />
            </button>
            <button
              className="flex h-9 w-9 items-center justify-center rounded-full text-onyx-black transition hover:bg-ivory-cream sm:h-10 sm:w-10"
              aria-label="Toggle search bar"
              aria-expanded={mobileSearchOpen}
              onClick={() => setMobileSearchOpen((prev) => !prev)}
              type="button"
            >
              <MaterialIcon name={mobileSearchOpen ? 'close' : 'search'} className="text-[21px] sm:text-[22px]" />
            </button>
          </div>

          {/* Logo */}
          <Link className="flex items-center justify-center justify-self-center" to="/">
            <img
              alt="SIORA Logo"
              className="h-auto w-[78px] object-contain sm:w-[96px] md:w-[120px]"
              decoding="async"
              fetchPriority="high"
              height={340}
              src={logoUrl}
              width={962}
            />
          </Link>

          {/* User / Bag / Wishlist Actions */}
          <div className="flex items-center justify-end gap-1.5 sm:gap-3 md:gap-5">
            <Link
              className="hidden whitespace-nowrap rounded-full border border-champagne-gold px-3.5 py-1.5 text-[11px] font-semibold uppercase tracking-[0.15em] text-onyx-black transition hover:bg-champagne-gold/10 lg:inline-flex"
              to="/demo"
            >
              {demoMode ? 'Demo mode' : 'Try Demo'}
            </Link>

            <Link
              className="relative flex h-9 w-9 items-center justify-center rounded-full transition-colors duration-300 hover:bg-ivory-cream hover:text-champagne-gold sm:h-10 sm:w-10"
              to="/favorites"
              aria-label="Wishlist"
            >
              <MaterialIcon name="favorite" className="text-[21px] sm:text-[22px]" />
              {favoriteItems.length > 0 ? (
                <span className="absolute right-0.5 top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-champagne-gold px-1 text-[10px] font-bold text-pure-white">
                  {favoriteItems.length}
                </span>
              ) : null}
            </Link>

            <Link
              className="relative flex h-9 w-9 items-center justify-center rounded-full transition-colors duration-300 hover:bg-ivory-cream hover:text-champagne-gold sm:h-10 sm:w-10"
              to="/cart"
              aria-label="Shopping bag"
            >
              <MaterialIcon name="shopping_bag" className="text-[21px] sm:text-[22px]" />
              {itemCount > 0 ? (
                <span className="absolute right-0.5 top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-champagne-gold px-1 text-[10px] font-bold text-pure-white">
                  {itemCount}
                </span>
              ) : null}
            </Link>

            {isAuthenticated ? (
              <div className="relative flex items-center justify-end" ref={userMenuRef}>
                <button
                  aria-label="Profile menu"
                  aria-expanded={showUserMenu}
                  className="relative flex h-9 w-9 items-center justify-center rounded-full transition-colors duration-300 hover:bg-ivory-cream hover:text-champagne-gold sm:h-10 sm:w-10"
                  onClick={() => setShowUserMenu((current) => !current)}
                  type="button"
                >
                  <MaterialIcon name="person" className="text-[22px] sm:text-[23px]" />
                </button>

                {showUserMenu ? (
                  <div className="absolute right-0 top-full z-50 mt-2.5 w-56 max-w-[calc(100vw-1.5rem)] overflow-hidden rounded-[22px] border border-[#e7ddcf] bg-pure-white shadow-[0_20px_45px_rgba(17,17,17,0.12)]">
                    <div className="border-b border-[#f1e7dc] px-4 py-3">
                      <p className="truncate text-sm font-medium text-onyx-black">{user?.name ?? 'Customer'}</p>
                      <p className="truncate text-xs text-on-surface-variant">{user?.email ?? 'customer@siora.com'}</p>
                    </div>
                    <div className="py-2">
                      <Link
                        className="flex items-center gap-3 px-4 py-3 text-sm text-on-surface-variant transition hover:bg-[#f6efe5] hover:text-onyx-black"
                        to="/profile"
                        onClick={() => setShowUserMenu(false)}
                      >
                        <MaterialIcon name="person" className="text-[18px]" />
                        <span>Profile</span>
                      </Link>
                      <Link
                        className="flex items-center gap-3 px-4 py-3 text-sm text-on-surface-variant transition hover:bg-[#f6efe5] hover:text-onyx-black"
                        to="/settings"
                        onClick={() => setShowUserMenu(false)}
                      >
                        <MaterialIcon name="settings" className="text-[18px]" />
                        <span>Settings</span>
                      </Link>
                      <button
                        className="flex w-full items-center gap-3 px-4 py-3 text-left text-sm text-on-surface-variant transition hover:bg-[#f6efe5] hover:text-onyx-black"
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
            ) : (
              <>
                <button
                  aria-label="Login or create account"
                  className="flex h-9 w-9 items-center justify-center rounded-full text-onyx-black transition hover:bg-ivory-cream hover:text-champagne-gold md:hidden"
                  onClick={() => {
                    setAuthMode('login')
                    setShowAuthModal(true)
                  }}
                  type="button"
                >
                  <MaterialIcon name="person" className="text-[22px]" />
                </button>
                <button
                  className="hidden whitespace-nowrap rounded-full border border-[#d8d3c8] px-4 py-2 text-xs font-medium uppercase tracking-[0.2em] text-onyx-black transition-colors duration-300 hover:border-champagne-gold hover:text-champagne-gold md:inline-flex"
                  onClick={() => {
                    setAuthMode('login')
                    setShowAuthModal(true)
                  }}
                  type="button"
                >
                  Login
                </button>
              </>
            )}
          </div>
        </div>

        {/* Mobile Search Expandable Bar */}
        {mobileSearchOpen ? (
          <div className="border-b border-[#d8d3c8] bg-ivory-cream/70 px-margin-mobile py-2.5 md:hidden">
            <div className="flex items-center gap-1">
              <ProductSearchField
                autoFocus
                className="flex-1 rounded-full border border-[#d8d3c8] bg-pure-white px-3.5 py-2 shadow-sm"
                iconClassName="shrink-0 text-[18px] text-onyx-black/70"
                inputClassName="ml-2 w-full border-none bg-transparent text-sm text-[#2f2f2f] outline-none ring-0 placeholder:text-xs placeholder:text-on-surface-variant/80"
                onChange={setSearchTerm}
                onSearch={handleSearchSubmit}
                placeholder="Search for a scent or brand..."
                value={searchTerm}
              />
              <button
                type="button"
                onClick={() => setMobileSearchOpen(false)}
                className="ml-1 text-xs uppercase text-on-surface-variant"
              >
                <MaterialIcon name="close" className="text-[18px]" />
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
                    className={`flex items-center gap-2 border-b-2 pb-1.5 font-label-sm text-label-sm uppercase tracking-[0.18em] transition-colors duration-300 ${
                      active
                        ? 'border-champagne-gold text-onyx-black'
                        : 'border-transparent text-on-surface-variant hover:border-champagne-gold hover:text-onyx-black'
                    }`}
                    to={item.to}
                  >
                    <span>{item.label}</span>
                    {hasChildren ? <MaterialIcon name="expand_more" className="text-[18px]" /> : null}
                  </Link>
                  {hasChildren ? (
                    <div className="invisible absolute left-0 top-full z-20 mt-3 w-52 rounded-[22px] border border-[#e7ddcf] bg-gradient-to-br from-[#fffdf9] via-[#fcf7ef] to-[#f8efe2] p-2.5 opacity-0 shadow-[0_20px_45px_rgba(17,17,17,0.12)] transition-all duration-300 group-hover:visible group-hover:opacity-100">
                      {categoriesQuery.isLoading ? <p className="px-3 py-2 text-xs text-on-surface-variant">Loading categories...</p> : null}
                      {categoriesQuery.isError ? <p className="px-3 py-2 text-xs text-red-600">Unable to load categories.</p> : null}
                      {!categoriesQuery.isLoading && !categoriesQuery.isError && categoryItems.length === 0 ? <p className="px-3 py-2 text-xs text-on-surface-variant">No categories available.</p> : null}
                      {categoryItems.map((child) => (
                        <Link
                          className="flex items-center justify-between rounded-2xl px-3 py-3 text-sm uppercase tracking-[0.18em] text-on-surface-variant transition-all duration-200 hover:bg-[#f2e6d8] hover:text-onyx-black"
                          key={child.id}
                          to={child.to}
                        >
                          <span>{child.label}</span>
                          <MaterialIcon name="arrow_forward" className="text-[15px] opacity-0 transition-all duration-200 group-hover:translate-x-1 group-hover:opacity-100" />
                        </Link>
                      ))}
                    </div>
                  ) : null}
                </li>
              )
            })}
          </ul>
        </nav>
        {demoMode ? <div className="bg-[#f5eddf] px-4 py-1.5 text-center text-[10px] font-medium uppercase tracking-[0.18em] text-[#705c37]">Demo session · changes are simulated and never saved</div> : null}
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
          aria-label="Mobile navigation"
          className={`absolute inset-y-0 left-0 flex w-[86vw] max-w-[320px] flex-col bg-[#fffdfa] shadow-2xl transition-transform duration-300 ${
            mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          <div className="flex items-center justify-between border-b border-[#e7ddcf] px-5 py-4">
            <Link to="/" onClick={() => setMobileMenuOpen(false)}>
              <img
                alt="SIORA Logo"
                className="h-6 w-auto object-contain"
                decoding="async"
                height={340}
                src={logoUrl}
                width={962}
              />
            </Link>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="flex h-9 w-9 items-center justify-center rounded-full text-onyx-black/70 transition hover:bg-[#f2e6d8] hover:text-onyx-black"
              aria-label="Close menu"
            >
              <MaterialIcon name="close" />
            </button>
          </div>

          <div className="custom-scrollbar flex-1 space-y-5 overflow-y-auto p-5">
            {/* Search in Drawer */}
            <ProductSearchField
              className="rounded-full border border-[#d8d3c8] bg-pure-white px-4 py-2.5 shadow-sm"
              enabled={mobileMenuOpen}
              iconClassName="shrink-0 text-[18px] text-onyx-black/60"
              inputClassName="ml-2 w-full bg-transparent text-sm text-onyx-black outline-none placeholder:text-on-surface-variant/70"
              onChange={setSearchTerm}
              onNavigate={() => setMobileMenuOpen(false)}
              onSearch={handleSearchSubmit}
              placeholder="Search for a scent..."
              value={searchTerm}
            />

            {/* Navigation Links */}
            <nav className="space-y-1.5">
              {navItems.map((item) => {
                const active = isNavItemActive(item, location)
                const hasChildren = item.label === 'Siora Collection'

                return (
                  <div key={item.label} className="space-y-1">
                    <div className="flex items-center gap-1">
                      <Link
                        to={item.to}
                        onClick={() => setMobileMenuOpen(false)}
                        className={`flex flex-1 items-center justify-between rounded-2xl px-4 py-3 font-label-sm text-sm uppercase tracking-[0.16em] transition-colors ${
                          active
                            ? 'bg-champagne-gold/15 font-semibold text-onyx-black'
                            : 'text-on-surface-variant hover:bg-[#f6efe5] hover:text-onyx-black'
                        }`}
                      >
                        <span>{item.label}</span>
                        {!hasChildren ? <MaterialIcon name="chevron_right" className="text-sm opacity-50" /> : null}
                      </Link>
                      {hasChildren ? (
                        <button
                          type="button"
                          aria-label={mobileCategoriesOpen ? 'Collapse categories' : 'Expand categories'}
                          aria-expanded={mobileCategoriesOpen}
                          onClick={() => setMobileCategoriesOpen((prev) => !prev)}
                          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-on-surface-variant transition hover:bg-[#f6efe5] hover:text-onyx-black"
                        >
                          <MaterialIcon
                            name="expand_more"
                            className={`text-[20px] transition-transform duration-200 ${mobileCategoriesOpen ? 'rotate-180' : ''}`}
                          />
                        </button>
                      ) : null}
                    </div>
                    {hasChildren && mobileCategoriesOpen ? (
                      <div className="ml-3 space-y-1 border-l-2 border-[#e7ddcf] pl-3">
                        {categoriesQuery.isLoading ? <p className="px-3 py-2 text-xs text-on-surface-variant">Loading categories...</p> : null}
                        {categoriesQuery.isError ? <p className="px-3 py-2 text-xs text-red-600">Unable to load categories.</p> : null}
                        {!categoriesQuery.isLoading && !categoriesQuery.isError && categoryItems.length === 0 ? <p className="px-3 py-2 text-xs text-on-surface-variant">No categories available.</p> : null}
                        {categoryItems.map((child) => (
                          <Link
                            key={child.id}
                            to={child.to}
                            onClick={() => setMobileMenuOpen(false)}
                            className="flex items-center justify-between rounded-xl px-3 py-2.5 text-xs uppercase tracking-[0.16em] text-on-surface-variant transition hover:bg-[#f6efe5] hover:text-onyx-black"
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

            {/* Mobile Quick Utilities */}
            <div className="space-y-1.5 border-t border-[#e7ddcf] pt-4">
              <Link
                to="/favorites"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center justify-between rounded-2xl px-4 py-2.5 text-sm text-on-surface-variant transition hover:bg-[#f6efe5] hover:text-onyx-black"
              >
                <span className="flex items-center gap-3">
                  <MaterialIcon name="favorite" className="text-[19px]" />
                  <span>Wishlist</span>
                </span>
                {favoriteItems.length > 0 ? (
                  <span className="rounded-full bg-champagne-gold px-2 py-0.5 text-[11px] font-semibold text-pure-white">
                    {favoriteItems.length}
                  </span>
                ) : null}
              </Link>
              <Link
                to="/cart"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center justify-between rounded-2xl px-4 py-2.5 text-sm text-on-surface-variant transition hover:bg-[#f6efe5] hover:text-onyx-black"
              >
                <span className="flex items-center gap-3">
                  <MaterialIcon name="shopping_bag" className="text-[19px]" />
                  <span>Shopping Bag</span>
                </span>
                {itemCount > 0 ? (
                  <span className="rounded-full bg-champagne-gold px-2 py-0.5 text-[11px] font-semibold text-pure-white">
                    {itemCount}
                  </span>
                ) : null}
              </Link>
              <Link
                to="/demo"
                onClick={() => setMobileMenuOpen(false)}
                className="mt-2 flex items-center justify-center gap-2 rounded-full border border-champagne-gold px-4 py-2.5 text-xs font-semibold uppercase tracking-[0.16em] text-onyx-black transition hover:bg-champagne-gold/10"
              >
                <MaterialIcon name="auto_awesome" className="text-[16px] text-champagne-gold" />
                <span>{demoMode ? 'Demo mode active' : 'Try Demo'}</span>
              </Link>
            </div>
          </div>

          {/* Drawer Bottom Actions */}
          <div className="border-t border-[#e7ddcf] bg-[#faf6ef] p-5">
            {isAuthenticated ? (
              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-champagne-gold text-sm font-bold text-pure-white">
                    {user?.name?.[0] ?? 'C'}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-onyx-black">{user?.name ?? 'Customer'}</p>
                    <p className="truncate text-xs text-on-surface-variant">{user?.email}</p>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2 pt-2">
                  <Link
                    to="/settings"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center justify-center gap-1.5 rounded-xl border border-[#d8d3c8] bg-pure-white py-2.5 text-xs font-medium uppercase tracking-wider text-onyx-black"
                  >
                    <MaterialIcon name="settings" className="text-sm" />
                    Settings
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      logout()
                      setMobileMenuOpen(false)
                    }}
                    className="flex items-center justify-center gap-1.5 rounded-xl border border-red-200 bg-pure-white py-2.5 text-xs font-medium uppercase tracking-wider text-red-600"
                  >
                    <MaterialIcon name="logout" className="text-sm" />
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
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-onyx-black py-3 text-xs font-semibold uppercase tracking-[0.2em] text-pure-white transition hover:bg-champagne-gold hover:text-onyx-black"
              >
                <MaterialIcon name="login" className="text-sm" />
                Login / Sign Up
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

  const demoMode = isDemoSession()

  return (
    <div className="min-h-screen overflow-x-clip bg-ivory-cream text-onyx-black">
      <StorefrontHeader />
      <div className={demoMode ? 'pt-[88px] md:pt-[144px]' : 'pt-[64px] md:pt-[118px]'} key={location.pathname}>
        <Suspense fallback={<PageSkeleton />}>
          <div className="siora-page-enter">
            <Outlet />
          </div>
        </Suspense>
      </div>

      <footer className="mt-10 border-t border-white/10 bg-[#0f0f0f] text-white">
        <div className="mx-auto flex max-w-7xl flex-col gap-8 px-margin-mobile py-10 md:px-margin-desktop lg:flex-row lg:justify-between">
          <div className="max-w-md space-y-3">
            <h3 className="text-sm font-semibold uppercase tracking-[0.3em] text-white/90">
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
      <AISupportWidget />
    </div>
  )
}
