import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link } from 'react-router-dom'
import { z } from 'zod'
import { AuthService } from '../api/services/AuthService'
import { StorefrontHeader } from '../layouts/StorefrontLayout'

const forgotPasswordSchema = z.object({
  email: z.string().min(1, 'Email is required').email('Enter a valid email'),
})

type ForgotPasswordValues = z.infer<typeof forgotPasswordSchema>

export function ForgotPasswordPage() {
  const [sent, setSent] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const { register, handleSubmit, formState: { errors } } = useForm<ForgotPasswordValues>({
    resolver: zodResolver(forgotPasswordSchema),
  })

  return (
    <>
      <StorefrontHeader />
      <main className="flex min-h-screen items-center justify-center bg-[#202020] px-4 pt-[150px] pb-10">
        <section className="w-full max-w-md rounded-[28px] border border-white/10 bg-[#2b2b2b] p-7 shadow-[0_30px_80px_rgba(0,0,0,0.45)] md:p-8">
          <div className="mb-7 text-center">
            <p className="text-xs font-medium uppercase tracking-[0.38em] text-champagne-gold">Siora</p>
            <h1 className="mt-3 text-3xl font-semibold text-white">Forgot Password</h1>
          </div>

          {sent ? (
            <div className="space-y-5 text-center">
              <p className="text-sm leading-6 text-green-300">
                An password reset email is send to you email. Check inbox.
              </p>
              <Link className="text-sm text-champagne-gold transition hover:text-white" to="/login">
                Back to Login
              </Link>
            </div>
          ) : (
            <form
              className="space-y-5"
              onSubmit={handleSubmit(async (values) => {
                setError(null)
                try {
                  await AuthService.forgotPassword(values.email)
                  setSent(true)
                } catch {
                  setError('Unable to send password reset email. Please try again.')
                }
              })}
            >
              <label className="block">
                <span className="mb-2 block text-xs font-medium uppercase tracking-[0.22em] text-white/70">Email</span>
                <input
                  className="w-full rounded-xl border border-white/10 bg-[#1b1b1b] px-4 py-3 text-white outline-none transition focus:border-champagne-gold focus:ring-1 focus:ring-champagne-gold"
                  placeholder="Enter your email"
                  type="email"
                  {...register('email')}
                />
                {errors.email ? <span className="mt-1 block text-sm text-red-300">{errors.email.message}</span> : null}
              </label>

              {error ? <p className="text-sm text-red-300">{error}</p> : null}

              <button
                className="w-full rounded-xl bg-champagne-gold px-5 py-3 text-sm font-medium uppercase tracking-[0.22em] text-onyx-black transition hover:bg-[#d9ba78]"
                type="submit"
              >
                Send Reset Email
              </button>
            </form>
          )}
        </section>
      </main>
    </>
  )
}
