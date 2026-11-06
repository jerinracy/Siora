import { createContext, PropsWithChildren, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { CartService } from '../api/services/CartService'
import { useAuth } from './AuthContext'
import { Cart, CartItem, ID, Product } from '../types/models'

interface CartContextValue {
  items: CartItem[]
  itemCount: number
  subtotal: number
  shipping: number
  discount: number
  total: number
  isLoading: boolean
  error: string | null
  /**
   * Adds a product and resolves with the cart returned by the API (or the guest
   * cart store). Callers such as "Buy Now" rely on the resolved cart - it is the
   * server-authoritative state that has already been applied to the context, so
   * navigating straight after the await can never show a stale bag.
   */
  addToCart: (product: Product, size?: string, quantity?: number, variantId?: ID) => Promise<Cart>
  updateQuantity: (itemId: ID, quantity: number) => Promise<void>
  removeFromCart: (itemId: ID) => Promise<void>
  clearCart: () => Promise<void>
  refreshCart: () => Promise<void>
}

const CartContext = createContext<CartContextValue | undefined>(undefined)

export function CartProvider({ children }: PropsWithChildren) {
  const { isAuthenticated, isLoading: authLoading } = useAuth()
  const [items, setItems] = useState<CartItem[]>([])
  const [subtotal, setSubtotal] = useState(0)
  const [shipping, setShipping] = useState(0)
  const [discount, setDiscount] = useState(0)
  const [total, setTotal] = useState(0)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const applyCart = useCallback((cart: Awaited<ReturnType<typeof CartService.get>>) => {
    setItems(cart.items)
    setSubtotal(cart.subtotal)
    setShipping(cart.shipping)
    setDiscount(cart.discount)
    setTotal(cart.total)
  }, [])

  const refreshCart = useCallback(async () => {
    setIsLoading(true)
    setError(null)
    try {
      const cart = await CartService.get()
      applyCart(cart)
    } catch {
      setError('Could not load cart')
      setItems([])
      setSubtotal(0)
      setShipping(0)
      setDiscount(0)
      setTotal(0)
    } finally {
      setIsLoading(false)
    }
  }, [applyCart])

  useEffect(() => {
    if (authLoading) return

    queueMicrotask(() => void refreshCart())
  }, [authLoading, isAuthenticated, refreshCart])

  const itemCount = useMemo(
    () => items.reduce((count, item) => count + item.quantity, 0),
    [items],
  )

  const addToCart = async (
    product: Product,
    size: string = product.sizes[0] ?? 'Standard',
    quantity: number = 1,
    variantId?: ID,
  ) => {
    const cart = await CartService.add({
      productId: product.id,
      size,
      quantity: Math.max(1, quantity),
      variantId,
    })
    applyCart(cart)
    return cart
  }

  const updateQuantity = async (itemId: ID, quantity: number) => {
    const cart = quantity <= 0
      ? await CartService.delete(itemId)
      : await CartService.update(itemId, { quantity })
    applyCart(cart)
  }

  const removeFromCart = async (itemId: ID) => {
    const cart = await CartService.delete(itemId)
    applyCart(cart)
  }

  const clearCart = async () => {
    await Promise.all(items.map((item) => CartService.delete(item.id)))
    await refreshCart()
  }

  const value = useMemo<CartContextValue>(
    () => ({
      items,
      itemCount,
      subtotal,
      shipping,
      discount,
      total,
      isLoading,
      error,
      addToCart,
      updateQuantity,
      removeFromCart,
      clearCart,
      refreshCart,
    }),
    [discount, error, isLoading, itemCount, items, shipping, subtotal, total, refreshCart],
  )

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}

export function useCart() {
  const context = useContext(CartContext)

  if (!context) {
    throw new Error('useCart must be used inside CartProvider')
  }

  return context
}
