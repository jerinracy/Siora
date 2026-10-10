import { zodResolver } from '@hookform/resolvers/zod'
import { isAxiosError } from 'axios'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link, useSearchParams } from 'react-router-dom'
import { z } from 'zod'
import { AuthService } from '../api/services/AuthService'
import { MaterialIcon } from '../components/ui/MaterialIcon'
import { SocialIcon } from '../components/ui/SocialIcon'
import { StorefrontHeader } from '../layouts/StorefrontLayout'

const resetPasswordSchema = z
  .object({
    newPassword: z.string().min(8, 'Password must be at least 8 characters'),
    confirmPassword: z.string().min(8, 'Confirm your password'),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  })

type ResetPasswordValues = z.infer<typeof resetPasswordSchema>

export function ResetPasswordPage() {
  const [searchParams] = useSearchParams()
  const [showNewPassword, setShowNewPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [status, setStatus] = useState<{ type: 'success' | 'error'; message: string } | null>(null)
  const token = searchParams.get('token') ?? ''
  const { register, handleSubmit, formState: { errors } } = useForm<ResetPasswordValues>({
    resolver: zodResolver(resetPasswordSchema),
  })

  return (
    <>
      <StorefrontHeader />
      <main className="min-h-screen bg-ivory-cream px-4 pb-12 pt-[170px] text-onyx-black">
        <div className="mx-auto flex max-w-5xl items-center justify-center py-10">
          <section className="w-full max-w-md rounded-[28px] border border-[#e7dccd] bg-[#fffdfb] p-7 shadow-[0_24px_60px_rgba(17,17,17,0.08)] md:p-8">
            <div className="mb-7 text-center">
              <p className="text-xs font-medium uppercase tracking-[0.38em] text-champagne-gold">Siora</p>
              <h1 className="mt-3 text-3xl font-semibold text-onyx-black">Reset Password</h1>
            </div>

            <form
              className="space-y-5"
              onSubmit={handleSubmit(async (values) => {
                if (!token) {
                  setStatus({ type: 'error', message: 'Link is invalid or expired.' })
                  return
                }

                setStatus(null)
                try {
                  const response = await AuthService.resetPassword({
                    token,
                    newPassword: values.newPassword,
                  })
                  setStatus({ type: 'success', message: response.message })
                } catch (error) {
                  const detail = isAxiosError<{ detail?: string }>(error) ? error.response?.data?.detail : null
                  setStatus({ type: 'error', message: detail || 'Link is invalid or expired.' })
                }
              })}
            >
              <div className="block">
                <span className="mb-2 block text-xs font-medium uppercase tracking-[0.22em] text-on-surface-variant">New Password</span>
                <div className="relative">
                  <input
                    className="w-full rounded-xl border border-[#d8d3c8] bg-[#f6f1eb] px-4 py-3 pr-11 text-onyx-black outline-none transition focus:border-champagne-gold focus:ring-1 focus:ring-champagne-gold"
                    type={showNewPassword ? 'text' : 'password'}
                    {...register('newPassword')}
                  />
                  <button
                    aria-label={showNewPassword ? 'Hide password' : 'Show password'}
                    className="absolute inset-y-0 right-3 flex items-center text-onyx-black/60 transition hover:text-onyx-black"
                    onClick={() => setShowNewPassword((current) => !current)}
                    type="button"
                  >
                    {showNewPassword ? <MaterialIcon name="visibility_off" className="text-[18px]" /> : <MaterialIcon name="visibility" className="text-[18px]" />}
                  </button>
                </div>
                {errors.newPassword ? <span className="mt-1 block text-sm text-error">{errors.newPassword.message}</span> : null}
              </div>

              <div className="block">
                <span className="mb-2 block text-xs font-medium uppercase tracking-[0.22em] text-on-surface-variant">Confirm Password</span>
                <div className="relative">
                  <input
                    className="w-full rounded-xl border border-[#d8d3c8] bg-[#f6f1eb] px-4 py-3 pr-11 text-onyx-black outline-none transition focus:border-champagne-gold focus:ring-1 focus:ring-champagne-gold"
                    type={showConfirmPassword ? 'text' : 'password'}
                    {...register('confirmPassword')}
                  />
                  <button
                    aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}
                    className="absolute inset-y-0 right-3 flex items-center text-onyx-black/60 transition hover:text-onyx-black"
                    onClick={() => setShowConfirmPassword((current) => !current)}
                    type="button"
                  >
                    {showConfirmPassword ? <MaterialIcon name="visibility_off" className="text-[18px]" /> : <MaterialIcon name="visibility" className="text-[18px]" />}
                  </button>
                </div>
                {errors.confirmPassword ? <span className="mt-1 block text-sm text-error">{errors.confirmPassword.message}</span> : null}
              </div>

              {status ? (
                <p className={`text-sm ${status.type === 'success' ? 'text-green-700' : 'text-error'}`}>
                  {status.message}
                </p>
              ) : null}

              {status?.type === 'success' ? (
                <Link
                  className="inline-flex w-full items-center justify-center rounded-xl bg-onyx-black px-5 py-3 text-sm font-medium uppercase tracking-[0.22em] text-pure-white transition hover:bg-champagne-gold hover:text-onyx-black"
                  to="/login"
                >
                  Login
                </Link>
              ) : (
                <button
                  className="w-full rounded-xl bg-onyx-black px-5 py-3 text-sm font-medium uppercase tracking-[0.22em] text-pure-white transition hover:bg-champagne-gold hover:text-onyx-black"
                  type="submit"
                >
                  Submit
                </button>
              )}
            </form>
          </section>
        </div>
      </main>

      <footer className="mt-10 border-t border-white/10 bg-[#0f0f0f] text-white">
        <div className="mx-auto flex max-w-7xl flex-col gap-8 px-margin-mobile py-10 md:px-margin-desktop lg:flex-row lg:justify-between">
          <div className="max-w-md space-y-3">
            <h3 className="text-sm font-semibold uppercase tracking-[0.3em] text-white/90">SIORA</h3>
            <p className="text-sm leading-7 text-white/70">
              Discover refined fragrances and luxury essentials crafted for modern living. From signature scents to thoughtful gifting, every experience is designed with elegance in mind.
            </p>
            <div className="flex items-center gap-3 pt-2">
              <a aria-label="Facebook" className="flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-white/5 transition hover:bg-white/10" href="#">
                <SocialIcon icon="facebook" platform="Facebook" className="text-white" size={20} />
              </a>
              <a aria-label="Instagram" className="flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-white/5 transition hover:bg-white/10" href="#">
                <SocialIcon icon="instagram" platform="Instagram" className="text-white" size={20} />
              </a>
            </div>
          </div>

          <div className="grid gap-8 sm:grid-cols-2 lg:min-w-[420px] lg:grid-cols-2">
            <div>
              <h4 className="mb-3 text-sm font-semibold uppercase tracking-[0.24em] text-white/90">Company</h4>
              <ul className="space-y-2 text-sm text-white/70">
                <li><Link className="transition hover:text-white" to="/">About Us</Link></li>
                <li><Link className="transition hover:text-white" to="/">Contact</Link></li>
                <li><Link className="transition hover:text-white" to="/">Careers</Link></li>
              </ul>
            </div>

            <div>
              <h4 className="mb-3 text-sm font-semibold uppercase tracking-[0.24em] text-white/90">Support</h4>
              <ul className="space-y-2 text-sm text-white/70">
                <li><Link className="transition hover:text-white" to="/">Shipping & Returns</Link></li>
                <li><Link className="transition hover:text-white" to="/">Privacy Policy</Link></li>
                <li><Link className="transition hover:text-white" to="/">Terms & Conditions</Link></li>
              </ul>
            </div>
          </div>
        </div>

        <div className="border-t border-white/10 px-margin-mobile py-4 text-center text-sm text-white/60 md:px-margin-desktop">
          © 2026 SIORA. All rights reserved.
        </div>
      </footer>
    </>
  )
}
