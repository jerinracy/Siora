import { zodResolver } from '@hookform/resolvers/zod'
import { isAxiosError } from 'axios'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link } from 'react-router-dom'
import { z } from 'zod'
import { Button } from '../components/ui/Button'
import { StorefrontHeader } from '../layouts/StorefrontLayout'
import { AuthService } from '../api/services/AuthService'

const registerSchema = z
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

type RegisterValues = z.infer<typeof registerSchema>

export function RegisterPage() {
  const [authError, setAuthError] = useState<string | null>(null)
  const [successEmail, setSuccessEmail] = useState<string | null>(null)
  const [resendMessage, setResendMessage] = useState<string | null>(null)
  const { register, handleSubmit, formState: { errors } } = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
  })

  return (
    <>
      <StorefrontHeader />
      <main className="flex min-h-screen items-center justify-center overflow-y-auto bg-[#202020] px-4 pt-[150px] pb-10">
        <section className="w-full max-w-md rounded-[28px] border border-white/10 bg-[#2b2b2b] p-7 shadow-[0_30px_80px_rgba(0,0,0,0.45)] md:p-8">
          <div className="mb-7 text-center">
            <p className="text-xs font-medium uppercase tracking-[0.38em] text-champagne-gold">Siora</p>
            <h1 className="mt-3 text-3xl font-semibold text-white">Create account</h1>
          </div>

          {successEmail ? (
            <div className="space-y-5 text-center">
              <p className="text-sm leading-6 text-green-300">
                Registration is successful. Please check your email and verify your account first.
              </p>
              {resendMessage ? <p className="text-sm text-white/70">{resendMessage}</p> : null}
              <div className="space-y-3">
                <Link
                  to="/login"
                  className="inline-flex w-full items-center justify-center rounded-xl bg-champagne-gold px-5 py-3 text-sm font-medium uppercase tracking-[0.22em] text-onyx-black transition hover:bg-[#d9ba78]"
                >
                  Go to Login
                </Link>
                <button
                  type="button"
                  className="text-sm text-champagne-gold transition hover:text-white"
                  onClick={async () => {
                    try {
                      setResendMessage(null)
                      await AuthService.resendVerification(successEmail)
                      setResendMessage('Verification email has been resent.')
                    } catch {
                      setResendMessage('Unable to resend verification email. Please try again.')
                    }
                  }}
                >
                  Resend verification email
                </button>
              </div>
            </div>
          ) : (
            <form
              className="space-y-5"
              onSubmit={handleSubmit(async (values) => {
                setAuthError(null)
                setResendMessage(null)
                try {
                  await AuthService.register({
                    email: values.email,
                    password: values.password,
                    firstName: values.firstName,
                    lastName: values.lastName,
                  })
                  setSuccessEmail(values.email)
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
                {...register('firstName')}
              />
              {errors.firstName ? <span className="mt-1 block text-sm text-red-300">{errors.firstName.message}</span> : null}
            </label>

            <label className="block">
              <span className="mb-2 block text-xs font-medium uppercase tracking-[0.22em] text-white/70">Last Name</span>
              <input
                className="w-full rounded-xl border border-white/10 bg-[#1b1b1b] px-4 py-3 text-white outline-none transition focus:border-champagne-gold focus:ring-1 focus:ring-champagne-gold"
                type="text"
                {...register('lastName')}
              />
              {errors.lastName ? <span className="mt-1 block text-sm text-red-300">{errors.lastName.message}</span> : null}
            </label>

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

            <label className="block">
              <span className="mb-2 block text-xs font-medium uppercase tracking-[0.22em] text-white/70">Confirm Password</span>
              <input
                className="w-full rounded-xl border border-white/10 bg-[#1b1b1b] px-4 py-3 text-white outline-none transition focus:border-champagne-gold focus:ring-1 focus:ring-champagne-gold"
                type="password"
                {...register('confirmPassword')}
              />
              {errors.confirmPassword ? <span className="mt-1 block text-sm text-red-300">{errors.confirmPassword.message}</span> : null}
            </label>

            {authError ? <p className="text-sm text-red-300">{authError}</p> : null}

            <Button className="w-full rounded-xl bg-champagne-gold px-5 py-3 text-sm font-medium uppercase tracking-[0.22em] text-onyx-black hover:bg-[#d9ba78]">
              Create Account
            </Button>
            </form>
          )}

          {!successEmail ? <p className="mt-6 text-center text-sm text-white/70">
            Already have an account?{' '}
            <Link className="font-medium text-champagne-gold hover:text-white" to="/login">
              Login
            </Link>
          </p> : null}
        </section>
      </main>
    </>
  )
}
