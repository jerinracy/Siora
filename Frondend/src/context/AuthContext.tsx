import { createContext, PropsWithChildren, useContext, useEffect, useMemo, useState } from 'react'
import { ACCESS_TOKEN_KEY, REFRESH_TOKEN_KEY } from '../constants/storage'
import { AuthService } from '../api/services/AuthService'
import { User } from '../types/models'
import { useToast } from './ToastContext'
import { DEMO_SESSION_KEY } from '../api/demo'

interface AuthContextValue {
  user: User | null
  isAuthenticated: boolean
  isLoading: boolean
  loginWithTokens: (user: User, accessToken: string, refreshToken: string) => void
  logout: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined)

export function AuthProvider({ children }: PropsWithChildren) {
  const { notify } = useToast()
  const [user, setUser] = useState<User | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    const demoRole = localStorage.getItem(DEMO_SESSION_KEY)
    if (demoRole) {
      const demoUser: User = demoRole === 'admin'
        ? { id: 1, name: 'Siora Admin', email: 'admin@siora.demo', role: 'super_admin' }
        : { id: 101, name: 'Amina Rahman', email: 'amina.rahman@example.com', role: 'customer' }
      queueMicrotask(() => {
        setUser(demoUser)
        setIsLoading(false)
      })
      return
    }
    const token = localStorage.getItem(ACCESS_TOKEN_KEY)
    if (!token) {
      queueMicrotask(() => setIsLoading(false))
      return
    }

    AuthService.me()
      .then(setUser)
      .catch(() => {
        localStorage.removeItem(ACCESS_TOKEN_KEY)
        localStorage.removeItem(REFRESH_TOKEN_KEY)
        setUser(null)
      })
      .finally(() => setIsLoading(false))
  }, [])

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isAuthenticated: Boolean(user),
      isLoading,
      loginWithTokens: (nextUser, accessToken, refreshToken) => {
        localStorage.setItem(ACCESS_TOKEN_KEY, accessToken)
        localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken)
        setUser(nextUser)
        notify(`Welcome back, ${nextUser.name.split(' ')[0]}. You are now signed in.`)
      },
      logout: async () => {
        try {
          await AuthService.logout()
        } catch {
          // Ignore network errors during logout.
        } finally {
          localStorage.removeItem(DEMO_SESSION_KEY)
          localStorage.removeItem(ACCESS_TOKEN_KEY)
          localStorage.removeItem(REFRESH_TOKEN_KEY)
          setUser(null)
          notify('You have been signed out.', 'info')
        }
      },
    }),
    [isLoading, notify, user],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)

  if (!context) {
    throw new Error('useAuth must be used inside AuthProvider')
  }

  return context
}
