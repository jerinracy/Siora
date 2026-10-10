import { zodResolver } from '@hookform/resolvers/zod'
import { useGoogleLogin } from '@react-oauth/google'
import { isAxiosError } from 'axios'
import { useEffect, useState, type FormEvent } from 'react'
import { useForm } from 'react-hook-form'
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom'
import type { Location } from 'react-router-dom'
import { z } from 'zod'
import { logoUrl } from '../constants/brand'
import { emptyHomePageContent } from '../constants/emptyHomePageContent'
import { MaterialIcon } from '../components/ui/MaterialIcon'
import { SocialIcon } from '../components/ui/SocialIcon'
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
  const [isGoogleLoading, setIsGoogleLoading] = useState(false)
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

  const googleLogin = useGoogleLogin({
    flow: 'auth-code',
    onSuccess: async ({ code }) => {
      if (!code) {
        setAuthError('Google login failed. Please try again.')
        setIsGoogleLoading(false)
        return
      }
      setIsGoogleLoading(true)
      setAuthError(null)
      setAuthSuccess(null)
      try {
        const response = await AuthService.googleLogin(code)
        loginWithTokens(response.user, response.accessToken, response.refreshToken)
        onClose()
      } catch {
        setAuthError('Google login failed. Please try again.')
      } finally {
        setIsGoogleLoading(false)
      }
    },
    onError: () => {
      setAuthError('Google login failed. Please try again.')
      setIsGoogleLoading(false)
    },
    onNonOAuthError: () => {
      setIsGoogleLoading(false)
    },
  })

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
          <>
            <div className="mt-6">
              <div className="mb-4 flex items-center gap-3 text-white/40">
                <div className="h-px flex-1 bg-white/10" />
                <span className="text-[10px] font-medium uppercase tracking-[0.35em]">Or</span>
                <div className="h-px flex-1 bg-white/10" />
              </div>

              <button
                className="flex w-full items-center justify-center gap-3 rounded-xl border border-white/10 bg-[#1b1b1b] px-4 py-3 text-sm font-medium text-white transition hover:border-champagne-gold hover:text-champagne-gold disabled:cursor-not-allowed disabled:opacity-60"
                disabled={isGoogleLoading}
                onClick={() => {
                  setAuthError(null)
                  setAuthSuccess(null)
                  setIsGoogleLoading(true)
                  googleLogin()
                }}
                type="button"
              >
                <svg aria-hidden="true" className="h-5 w-5" viewBox="0 0 24 24">
                  <path d="M21.805 10.023h-9.764v3.954h5.563c-.243 1.3-1.547 3.954-5.563 3.954-3.35 0-6.078-2.77-6.078-6.175s2.728-6.175 6.078-6.175c1.91 0 3.194.81 3.927 1.504l2.68-2.6C16.168 2.117 13.802 1 10.50 1 4.93 1 .95 5.08.95 10.756S4.93 20.51 10.5 20.51c6.035 0 10.05-4.232 10.05-10.197 0-.68-.073-1.195-.245-1.69z" fill="#EA4335"/>
                  <path d="M3.78 6.89l3.56 2.61c.98-1.885 2.99-3.21 6.16-3.21 1.91 0 3.19.81 3.93 1.5l2.68-2.6C16.17 2.12 13.8 1 10.5 1c-3.96 0-7.4 2.18-9.02 5.39z" fill="#FBBC05"/>
                  <path d="M10.5 20.51c2.78 0 5.13-.92 6.84-2.5l-3.18-2.7c-.9.61-2.07 1.04-3.66 1.04-2.69 0-4.99-1.82-5.8-4.29l-3.28 2.53C.95 17.2 5.1 20.51 10.5 20.51z" fill="#34A853"/>
                  <path d="M21.805 10.023h-9.764v3.954h5.563c-.243 1.3-1.547 3.954-5.563 3.954-3.35 0-6.078-2.77-6.078-6.175S7.18 5.98 10.53 5.98c1.91 0 3.194.81 3.927 1.504l2.68-2.6C16.168 2.117 13.802 1 10.5 1 4.93 1 .95 5.08.95 10.756S4.93 20.51 10.5 20.51c6.035 0 10.05-4.232 10.05-10.197 0-.68-.073-1.195-.245-1.69z" fill="none"/>
                </svg>
                <span>{isGoogleLoading ? 'Connecting...' : 'Login With Google'}</span>
              </button>
            </div>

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
          </>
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

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (searchTerm.trim()) {
      navigate(`/products?brand=${encodeURIComponent(searchTerm.trim())}`)
      setMobileSearchOpen(false)
      setMobileMenuOpen(false)
    }
  }

  return (
    <header className="fixed top-0 z-50 w-full border-b border-outline-variant/50 bg-pure-white shadow-sm">
      <div className="flex w-full flex-col">
        <div className="grid min-h-[68px] grid-cols-[auto_1fr_auto] items-center border-b border-[#d8d3c8] px-margin-mobile md:grid-cols-[1fr_auto_1fr] md:px-margin-desktop">
          {/* Desktop Search Bar */}
          <div className="hidden w-full max-w-[310px] items-center rounded-full border border-[#d8d3c8] bg-pure-white px-4 py-2.5 shadow-[0_1px_0_rgba(17,17,17,0.04)] md:flex">
            <MaterialIcon name="search" className="shrink-0 text-[20px] text-onyx-black/70" />
            <form onSubmit={handleSearchSubmit} className="flex-1">
              <input
                className="ml-2 w-full border-none bg-transparent text-base font-normal text-[#2f2f2f] outline-none ring-0 placeholder:text-sm placeholder:font-normal placeholder:text-on-surface-variant/80 focus:border-none focus:outline-none focus:ring-0"
                placeholder="Search for a scent..."
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </form>
          </div>

          {/* Mobile Menu & Search Buttons */}
          <div className="flex items-center gap-1 md:hidden">
            <button
              className="flex h-10 w-10 items-center justify-center rounded-full text-onyx-black transition hover:bg-ivory-cream"
              aria-label="Open navigation menu"
              onClick={() => setMobileMenuOpen(true)}
              type="button"
            >
              <MaterialIcon name="menu" className="text-[24px]" />
            </button>
            <button
              className="flex h-10 w-10 items-center justify-center rounded-full text-onyx-black transition hover:bg-ivory-cream"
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
              className="h-auto w-[90px] object-contain sm:w-[100px] md:w-[120px]" 
              src={logoUrl} 
            />
          </Link>

          {/* User / Bag / Wishlist Actions */}
          <div className="flex items-center justify-end gap-3 sm:gap-4 md:gap-6">
            {isAuthenticated ? (
              <>
                <Link className="relative transition-all duration-300 hover:text-champagne-gold" to="/favorites" aria-label="Wishlist">
                  <MaterialIcon name="favorite" className="text-[22px] sm:text-[23px]" />
                  {favoriteItems.length > 0 ? (
                    <span className="absolute -right-2 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-champagne-gold px-1 text-[10px] font-bold text-pure-white">
                      {favoriteItems.length}
                    </span>
                  ) : null}
                </Link>
                <Link className="relative transition-all duration-300 hover:text-champagne-gold" to="/cart" aria-label="Shopping bag">
                  <MaterialIcon name="shopping_bag" className="text-[22px] sm:text-[23px]" />
                  {itemCount > 0 ? (
                    <span className="absolute -right-2 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-champagne-gold px-1 text-[10px] font-bold text-pure-white">
                      {itemCount}
                    </span>
                  ) : null}
                </Link>
                <div className="relative flex items-center justify-end">
                  <button
                    aria-label="Profile menu"
                    className="relative transition-all duration-300 hover:text-champagne-gold"
                    onClick={() => setShowUserMenu((current) => !current)}
                    type="button"
                  >
                    <MaterialIcon name="person" className="text-[22px] sm:text-[23px]" />
                  </button>

                  {showUserMenu ? (
                    <div className="absolute -right-2 top-full z-50 mt-3 w-56 overflow-hidden rounded-[22px] border border-[#e7ddcf] bg-pure-white shadow-[0_20px_45px_rgba(17,17,17,0.12)]">
                      <div className="border-b border-[#f1e7dc] px-4 py-3">
                        <p className="text-sm font-medium text-onyx-black">{user?.name ?? 'Customer'}</p>
                        <p className="text-xs text-on-surface-variant">{user?.email ?? 'customer@siora.com'}</p>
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
              </>
            ) : (
              <div className="flex items-center gap-2.5 sm:gap-3 md:gap-4">
                <Link className="relative transition-all duration-300 hover:text-champagne-gold" to="/favorites" aria-label="Wishlist">
                  <MaterialIcon name="favorite" className="text-[22px] sm:text-[23px]" />
                  {favoriteItems.length > 0 ? (
                    <span className="absolute -right-2 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-champagne-gold px-1 text-[10px] font-bold text-pure-white">
                      {favoriteItems.length}
                    </span>
                  ) : null}
                </Link>
                <Link className="relative transition-all duration-300 hover:text-champagne-gold" to="/cart" aria-label="Shopping bag">
                  <MaterialIcon name="shopping_bag" className="text-[22px] sm:text-[23px]" />
                  {itemCount > 0 ? (
                    <span className="absolute -right-2 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-champagne-gold px-1 text-[10px] font-bold text-pure-white">
                      {itemCount}
                    </span>
                  ) : null}
                </Link>
                <button
                  className="rounded-full border border-[#d8d3c8] px-3 py-1.5 text-[11px] font-medium uppercase tracking-[0.2em] text-onyx-black transition-colors duration-300 hover:border-champagne-gold hover:text-champagne-gold sm:px-4 sm:py-2 sm:text-xs"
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
            <form onSubmit={handleSearchSubmit} className="flex items-center rounded-full border border-[#d8d3c8] bg-pure-white px-3.5 py-2 shadow-sm">
              <MaterialIcon name="search" className="shrink-0 text-[18px] text-onyx-black/70" />
              <input
                autoFocus
                className="ml-2 w-full border-none bg-transparent text-sm text-[#2f2f2f] outline-none ring-0 placeholder:text-xs placeholder:text-on-surface-variant/80"
                placeholder="Search for a scent or brand..."
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
              <button
                type="button"
                onClick={() => setMobileSearchOpen(false)}
                className="ml-1 text-xs uppercase text-on-surface-variant"
              >
                <MaterialIcon name="close" className="text-[18px]" />
              </button>
            </form>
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
          className={`absolute inset-y-0 left-0 flex w-full max-w-xs flex-col bg-[#fffdfa] shadow-2xl transition-transform duration-300 ${
            mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          <div className="flex items-center justify-between border-b border-[#e7ddcf] p-5">
            <Link to="/" onClick={() => setMobileMenuOpen(false)}>
              <img alt="SIORA Logo" className="h-7 w-auto object-contain" src={logoUrl} />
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

          <div className="flex-1 space-y-6 overflow-y-auto p-5 custom-scrollbar">
            {/* Search in Drawer */}
            <form
              onSubmit={handleSearchSubmit}
              className="flex items-center rounded-full border border-[#d8d3c8] bg-pure-white px-4 py-2.5 shadow-sm"
            >
              <MaterialIcon name="search" className="shrink-0 text-[18px] text-onyx-black/60" />
              <input
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search for a scent..."
                className="ml-2 w-full bg-transparent text-sm text-onyx-black outline-none placeholder:text-on-surface-variant/70"
              />
            </form>

            {/* Navigation Links */}
            <nav className="space-y-1.5">
              {navItems.map((item) => {
                const active = isNavItemActive(item, location)
                const hasChildren = item.label === 'Siora Collection'

                return (
                  <div key={item.label} className="space-y-1">
                    <Link
                      to={item.to}
                      onClick={() => setMobileMenuOpen(false)}
                      className={`flex items-center justify-between rounded-2xl px-4 py-3 font-label-sm text-sm uppercase tracking-[0.16em] transition-colors ${
                        active
                          ? 'bg-champagne-gold/15 font-semibold text-onyx-black'
                          : 'text-on-surface-variant hover:bg-[#f6efe5] hover:text-onyx-black'
                      }`}
                    >
                      <span>{item.label}</span>
                      <MaterialIcon name="chevron_right" className="text-sm opacity-50" />
                    </Link>
                    {hasChildren ? (
                      <div className="ml-3 space-y-1 border-l-2 border-[#e7ddcf] pl-3">
                        {categoriesQuery.isLoading ? <p className="px-3 py-2 text-xs text-on-surface-variant">Loading categories...</p> : null}
                        {categoriesQuery.isError ? <p className="px-3 py-2 text-xs text-red-600">Unable to load categories.</p> : null}
                        {!categoriesQuery.isLoading && !categoriesQuery.isError && categoryItems.length === 0 ? <p className="px-3 py-2 text-xs text-on-surface-variant">No categories available.</p> : null}
                        {categoryItems.map((child) => (
                          <Link
                            key={child.id}
                            to={child.to}
                            onClick={() => setMobileMenuOpen(false)}
                            className="flex items-center justify-between rounded-xl px-3 py-2 text-xs uppercase tracking-[0.16em] text-on-surface-variant transition hover:bg-[#f6efe5] hover:text-onyx-black"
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
  const { footer } = content ?? emptyHomePageContent

  return (
    <div className="min-h-screen bg-ivory-cream text-onyx-black">
      <StorefrontHeader />
      <div className="pt-[120px]">
        <Outlet />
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
            {footer.sections.map((section) => (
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

        <div className="border-t border-white/10 px-margin-mobile py-4 text-center text-sm text-white/60 md:px-margin-desktop">
          {footer.copyright}
        </div>
      </footer>
    </div>
  )
}
