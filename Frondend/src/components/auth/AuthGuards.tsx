import { MouseEvent, ReactElement, ReactNode } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { ACCESS_TOKEN_KEY } from '../../constants/storage'
import { LoadingState } from '../common/StateView'

export const CHECKOUT_PATH = '/checkout'
export const CHECKOUT_AUTH_MESSAGE = 'Please log in to continue with checkout.'
export const ORDER_HISTORY_AUTH_MESSAGE = 'Please log in to view your order history.'

function loginState(from: string, notice?: string) {
  return notice ? { from, notice } : { from }
}

export function RequireAuth({ children, notice }: { children: ReactElement; notice?: string }) {
  const { isAuthenticated, isLoading } = useAuth()
  const location = useLocation()

  if (isLoading) {
    return <LoadingState />
  }

  if (!isAuthenticated) {
    return (
      <Navigate
        replace
        state={loginState(`${location.pathname}${location.search}`, notice)}
        to="/login"
      />
    )
  }

  return children
}

export function CheckoutLink({ children, className }: { children: ReactNode; className?: string }) {
  const { isAuthenticated, isLoading } = useAuth()
  const navigate = useNavigate()

  const handleClick = (event: MouseEvent<HTMLAnchorElement>) => {
    if (isAuthenticated) return
    if (isLoading && localStorage.getItem(ACCESS_TOKEN_KEY)) return

    event.preventDefault()
    navigate('/login', { state: loginState(CHECKOUT_PATH, CHECKOUT_AUTH_MESSAGE) })
  }

  return (
    <Link className={className} onClick={handleClick} to={CHECKOUT_PATH}>
      {children}
    </Link>
  )
}
