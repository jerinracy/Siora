import { zodResolver } from '@hookform/resolvers/zod'
import { isAxiosError } from 'axios'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { z } from 'zod'
import { Button } from '../components/ui/Button'
import { useAuth } from '../context/AuthContext'
import { StorefrontHeader } from '../layouts/StorefrontLayout'
import { AuthService } from '../api/services/AuthService'
import { getAccessTokenRole, isAdminRole } from '../utils/auth'

const loginSchema = z.object({
  email: z.string().email('Enter a valid email'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
})

type LoginValues = z.infer<typeof loginSchema>

export function LoginPage() {
  const { loginWithTokens } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const [authError, setAuthError] = useState<string | null>(null)
  const [notVerifiedEmail, setNotVerifiedEmail] = useState<string | null>(null)
  const [resendMessage, setResendMessage] = useState<string | null>(null)
  const registrationSuccess = (location.state as { registrationSuccess?: string } | null)?.registrationSuccess
  const notice = (location.state as { notice?: string } | null)?.notice
  const redirectTo = (location.state as { from?: string } | null)?.from
  const safeRedirect = redirectTo && redirectTo.startsWith('/') && !redirectTo.startsWith('//')
    ? redirectTo
    : '/'
  const { register, handleSubmit, formState: { errors } } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
  })

  return (
    <>
      <StorefrontHeader />
      <main className="flex min-h-screen items-center justify-center bg-[#202020] px-4 pt-[150px] pb-10">
        <section className="w-full max-w-md rounded-[28px] border border-white/10 bg-[#2b2b2b] p-7 shadow-[0_30px_80px_rgba(0,0,0,0.45)] md:p-8">
          <div className="mb-7 text-center">
            <p className="text-xs font-medium uppercase tracking-[0.38em] text-champagne-gold">Siora</p>
            <h1 className="mt-3 text-3xl font-semibold text-white">Welcome back</h1>
          </div>

          <form
            className="space-y-5"
            onSubmit={handleSubmit(async (values) => {
              setAuthError(null)
              setNotVerifiedEmail(null)
              setResendMessage(null)
              try {
                const response = await AuthService.login(values)
                loginWithTokens(response.user, response.accessToken, response.refreshToken)
                const role = getAccessTokenRole(response.accessToken) ?? response.user.role
                navigate(isAdminRole(role) ? '/admin/dashboard' : safeRedirect, { replace: true })
              } catch (error) {
                const detail = isAxiosError<{ detail?: { code?: string; message?: string } | string }>(error)
                  ? error.response?.data?.detail
                  : null
                if (typeof detail === 'object' && detail?.code === 'EMAIL_NOT_VERIFIED') {
                  setNotVerifiedEmail(values.email)
                  setAuthError('Please verify your email first')
                  return
                }
                setAuthError('Invalid email or password')
              }
            })}
          >
            <label className="block">
              <span className="mb-2 block text-xs font-medium uppercase tracking-[0.22em] text-white/70">Email</span>
              <input
                className="w-full rounded-xl border border-white/10 bg-[#1b1b1b] px-4 py-3 text-white outline-none transition focus:border-champagne-gold focus:ring-1 focus:ring-champagne-gold"
                type="email"
                {...register('email')}
              />
              {errors.email ? <span className="mt-1 block text-sm text-red-300">{errors.email.message}</span> : null}
            </label>

            <label className="block">
              <span className="mb-2 block text-xs font-medium uppercase tracking-[0.22em] text-white/70">Password</span>
              <input
                className="w-full rounded-xl border border-white/10 bg-[#1b1b1b] px-4 py-3 text-white outline-none transition focus:border-champagne-gold focus:ring-1 focus:ring-champagne-gold"
                type="password"
                {...register('password')}
              />
              {errors.password ? <span className="mt-1 block text-sm text-red-300">{errors.password.message}</span> : null}
            </label>

            {notice ? <p className="text-sm text-champagne-gold">{notice}</p> : null}
            {registrationSuccess ? <p className="text-sm text-green-300">{registrationSuccess}</p> : null}
            {authError ? <p className="text-sm text-red-300">{authError}</p> : null}
            {notVerifiedEmail ? (
              <div className="space-y-2">
                {resendMessage ? <p className="text-sm text-white/70">{resendMessage}</p> : null}
                <button
                  type="button"
                  className="text-sm text-champagne-gold transition hover:text-white"
                  onClick={async () => {
                    try {
                      await AuthService.resendVerification(notVerifiedEmail)
                      setResendMessage('Verification email has been resent.')
                    } catch {
                      setResendMessage('Unable to resend verification email. Please try again.')
                    }
                  }}
                >
                  Resend verification email
                </button>
              </div>
            ) : null}

            <div className="text-right">
              <Link className="text-sm text-champagne-gold transition hover:text-white" to="/forgot-password">
                Forgot Password?
              </Link>
            </div>

            <Button className="w-full rounded-xl bg-champagne-gold px-5 py-3 text-sm font-medium uppercase tracking-[0.22em] text-onyx-black hover:bg-[#d9ba78]">
              Login
            </Button>
          </form>

          <p className="mt-6 text-center text-sm text-white/70">
            Don&apos;t have an account?{' '}
            <Link className="font-medium text-champagne-gold hover:text-white" to="/register">
              Create Account
            </Link>
          </p>
        </section>
      </main>
    </>
  )
}
