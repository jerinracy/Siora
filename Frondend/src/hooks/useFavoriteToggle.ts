import { useCallback } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useFavorites } from '../context/FavoritesContext'
import { Product } from '../types/models'

export const FAVORITES_AUTH_MESSAGE = 'Please log in to save your favorites to your account.'
export const FAVORITES_PAGE_AUTH_MESSAGE = 'Please log in to see your saved favorites.'

/**
 * Favorite heart behaviour shared by every product surface.
 *
 * Signed-in visitors toggle straight against the API. Guests are asked to log in
 * first: the tapped product is remembered, the login page opens with a notice,
 * and the favorite is saved as soon as the session becomes authenticated.
 */
export function useFavoriteToggle() {
  const { isAuthenticated } = useAuth()
  const { isFavorite, toggleFavorite, deferFavorite } = useFavorites()
  const navigate = useNavigate()
  const location = useLocation()

  const requestLogin = useCallback(
    (notice: string) => {
      navigate('/login', {
        state: { from: `${location.pathname}${location.search}`, notice },
      })
    },
    [location.pathname, location.search, navigate],
  )

  const handleFavoriteToggle = useCallback(
    async (product: Product) => {
      if (!isAuthenticated) {
        deferFavorite(product)
        requestLogin(FAVORITES_AUTH_MESSAGE)
        return
      }

      await toggleFavorite(product)
    },
    [deferFavorite, isAuthenticated, requestLogin, toggleFavorite],
  )

  return { isFavorite, handleFavoriteToggle, requestLogin }
}