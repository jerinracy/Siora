import { createContext, PropsWithChildren, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { FavoriteService } from '../api/services/FavoriteService'
import { ID, Product } from '../types/models'
import { useAuth } from './AuthContext'

const PENDING_FAVORITE_KEY = 'siora.pendingFavorite'

interface FavoritesContextValue {
  items: Product[]
  isLoading: boolean
  isFavorite: (productId: ID) => boolean
  toggleFavorite: (product: Product) => Promise<void>
  removeFavorite: (productId: ID) => Promise<void>
  clearFavorites: () => Promise<void>
  /** Remembers a guest intent so the favorite can be saved right after login. */
  deferFavorite: (product: Product) => void
}

const FavoritesContext = createContext<FavoritesContextValue | undefined>(undefined)

function readPendingFavoriteId(): string | null {
  try {
    return sessionStorage.getItem(PENDING_FAVORITE_KEY)
  } catch {
    return null
  }
}

function clearPendingFavorite() {
  try {
    sessionStorage.removeItem(PENDING_FAVORITE_KEY)
  } catch {
    // Ignore storage failures; the deferred favorite is best-effort.
  }
}

/**
 * Favorites belong to a customer account, so they are read from and written to
 * the API. Guests are sent to the login page instead, and the product they
 * tried to save is replayed once the session is authenticated.
 */
export function FavoritesProvider({ children }: PropsWithChildren) {
  const { isAuthenticated, isLoading: authLoading } = useAuth()
  const [items, setItems] = useState<Product[]>([])
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    if (authLoading) return

    const load = async () => {
      setIsLoading(true)
      try {
        if (!isAuthenticated) {
          setItems([])
          return
        }

        const favorites = await FavoriteService.getAll()
        setItems(favorites)

        const pendingId = readPendingFavoriteId()
        if (!pendingId) return
        clearPendingFavorite()
        if (favorites.some((product) => String(product.id) === pendingId)) return
        const added = await FavoriteService.add(pendingId)
        setItems((currentItems) =>
          currentItems.some((item) => item.id === added.id) ? currentItems : [...currentItems, added],
        )
      } catch {
        setItems([])
      } finally {
        setIsLoading(false)
      }
    }

    void load()
  }, [authLoading, isAuthenticated])

  const isFavorite = useCallback(
    (productId: ID) => items.some((product) => product.id === productId),
    [items],
  )

  const toggleFavorite = useCallback(
    async (product: Product) => {
      if (items.some((item) => item.id === product.id)) {
        await FavoriteService.remove(product.id)
        setItems((currentItems) => currentItems.filter((item) => item.id !== product.id))
        return
      }

      const added = await FavoriteService.add(product.id)
      setItems((currentItems) =>
        currentItems.some((item) => item.id === added.id) ? currentItems : [...currentItems, added],
      )
    },
    [items],
  )

  const removeFavorite = useCallback(async (productId: ID) => {
    await FavoriteService.remove(productId)
    setItems((currentItems) => currentItems.filter((item) => item.id !== productId))
  }, [])

  const clearFavorites = useCallback(async () => {
    await Promise.all(items.map((item) => FavoriteService.remove(item.id)))
    setItems([])
  }, [items])

  const deferFavorite = useCallback((product: Product) => {
    try {
      sessionStorage.setItem(PENDING_FAVORITE_KEY, String(product.id))
    } catch {
      // Ignore storage failures; the visitor can retry the tap after logging in.
    }
  }, [])

  const value = useMemo<FavoritesContextValue>(
    () => ({
      items,
      isLoading,
      isFavorite,
      toggleFavorite,
      removeFavorite,
      clearFavorites,
      deferFavorite,
    }),
    [clearFavorites, deferFavorite, isFavorite, isLoading, items, removeFavorite, toggleFavorite],
  )

  return <FavoritesContext.Provider value={value}>{children}</FavoritesContext.Provider>
}

export function useFavorites() {
  const context = useContext(FavoritesContext)

  if (!context) {
    throw new Error('useFavorites must be used inside FavoritesProvider')
  }

  return context
}