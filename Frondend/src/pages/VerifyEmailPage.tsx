import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { AuthService } from '../api/services/AuthService'
import { StorefrontHeader } from '../layouts/StorefrontLayout'

type VerifyState = 'loading' | 'success' | 'error'

export function VerifyEmailPage() {
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token')
  const [state, setState] = useState<VerifyState>(() => (token ? 'loading' : 'error'))
  const didVerify = useRef(false)

  useEffect(() => {
    if (!token) {
      return
    }

    if (didVerify.current) {
      return
    }

    didVerify.current = true
    AuthService.verifyEmail(token)
      .then(() => setState('success'))
      .catch(() => setState('error'))
  }, [token])

  return (
    <>
      <StorefrontHeader />
      <main className="flex min-h-screen items-center justify-center bg-[#202020] px-4 pt-[150px] pb-10">
        <section className="w-full max-w-md rounded-[28px] border border-white/10 bg-[#2b2b2b] p-7 text-center shadow-[0_30px_80px_rgba(0,0,0,0.45)] md:p-8">
          <p className="text-xs font-medium uppercase tracking-[0.38em] text-champagne-gold">Siora</p>
          <h1 className="mt-3 text-3xl font-semibold text-white">Email verification</h1>

          {state === 'loading' ? (
            <div className="mt-8 flex justify-center">
              <div className="h-10 w-10 animate-spin rounded-full border-2 border-white/20 border-t-champagne-gold" />
            </div>
          ) : null}

          {state === 'success' ? (
            <div className="mt-8 space-y-5">
              <p className="text-sm leading-6 text-green-300">
                Account verification is success. Please Login.
              </p>
              <Link
                className="inline-flex w-full items-center justify-center rounded-xl bg-champagne-gold px-5 py-3 text-sm font-medium uppercase tracking-[0.22em] text-onyx-black transition hover:bg-[#d9ba78]"
                to="/login"
              >
                Login
              </Link>
            </div>
          ) : null}

          {state === 'error' ? (
            <div className="mt-8 space-y-5">
              <p className="text-sm leading-6 text-red-300">Link is invalid or expired.</p>
              <Link className="text-sm text-champagne-gold transition hover:text-white" to="/login">
                Resend verification email
              </Link>
            </div>
          ) : null}
        </section>
      </main>
    </>
  )
}
