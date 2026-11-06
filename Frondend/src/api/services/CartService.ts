import { Cart, CartItem, ID, Order, Product, ProductVariant } from '../../types/models'
import { ACCESS_TOKEN_KEY } from '../../constants/storage'
import { api } from '../axios'
import { endpoints } from '../endpoints'
import { mapCart, mapOrder, mapProduct, toCheckoutPayload } from '../mappers'

const GUEST_CART_KEY = 'siora.guestCart'

type GuestCartItem = {
  id: ID
  product: Product
  size: string
  quantity: number
  variantId?: ID
  unitPrice?: number
  variant?: ProductVariant
}

function getGuestItems(): GuestCartItem[] {
  try {
    const stored = localStorage.getItem(GUEST_CART_KEY)
    if (!stored) return []
    const parsed = JSON.parse(stored)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function persistGuestItems(items: GuestCartItem[]) {
  localStorage.setItem(GUEST_CART_KEY, JSON.stringify(items))
}

function clearGuestCart() {
  localStorage.removeItem(GUEST_CART_KEY)
}

function getItemUnitPrice(item: GuestCartItem): number {
  if (item.unitPrice !== undefined && item.unitPrice !== null) return item.unitPrice
  if (item.variant?.price !== undefined && item.variant.price !== null) return item.variant.price
  if (item.product.variants && item.size) {
    const v = item.product.variants.find(
      (x) => x.name.toLowerCase() === item.size.toLowerCase()
    )
    if (v?.price !== undefined && v.price !== null) return v.price
  }
  return item.product.price
}

function guestCartTotal(items: GuestCartItem[]): Pick<Cart, 'subtotal' | 'shipping' | 'discount' | 'total'> {
  const subtotal = items.reduce((sum, item) => sum + getItemUnitPrice(item) * item.quantity, 0)
  const shipping = subtotal >= 1000 || items.length === 0 ? 0 : 60
  return {
    subtotal,
    shipping,
    discount: 0,
    total: subtotal + shipping,
  }
}

function guestCartToState(items: GuestCartItem[]): Cart {
  return {
    items: items.map((item): CartItem => ({
      ...item,
      unitPrice: getItemUnitPrice(item),
    })),
    ...guestCartTotal(items),
  }
}

function hasToken(): boolean {
  return Boolean(localStorage.getItem(ACCESS_TOKEN_KEY))
}

export const CartService = {
  get: async (): Promise<Cart> => {
    if (!hasToken()) {
      return guestCartToState(getGuestItems())
    }

    const guestItems = getGuestItems()
    if (guestItems.length > 0) {
      await Promise.allSettled(
        guestItems.map((item) =>
          api.post(endpoints.cart, {
            product_id: item.product.id,
            variant_id: item.variantId,
            size: item.size,
            quantity: item.quantity,
          }),
        ),
      )
      clearGuestCart()
    }

    const { data } = await api.get(endpoints.cart)
    return mapCart(data)
  },
  add: async (payload: {
    productId: ID
    size: string
    quantity: number
    variantId?: ID
  }): Promise<Cart> => {
    if (!hasToken()) {
      const next = [...getGuestItems()]
      const existing = next.find(
        (item) =>
          item.product.id === payload.productId &&
          (payload.variantId ? item.variantId === payload.variantId : item.size === payload.size),
      )
      const { data } = await api.get(endpoints.productDetails(payload.productId))
      const product = mapProduct(data)
      const matchedVariant =
        (payload.variantId ? product.variants?.find((v) => String(v.id) === String(payload.variantId)) : null) ||
        (payload.size ? product.variants?.find((v) => v.name.toLowerCase() === payload.size.toLowerCase()) : null)

      const unitPrice =
        matchedVariant?.price !== undefined && matchedVariant?.price !== null
          ? matchedVariant.price
          : product.price

      if (existing) {
        existing.quantity += payload.quantity
      } else {
        next.push({
          id: `${payload.productId}-${payload.size}-${Date.now()}`,
          product,
          size: payload.size,
          quantity: payload.quantity,
          variantId: payload.variantId ?? matchedVariant?.id,
          unitPrice,
          variant: matchedVariant || undefined,
        })
      }
      persistGuestItems(next)
      return guestCartToState(next)
    }

    const cartBefore = mapCart((await api.get(endpoints.cart)).data)
    const existing = cartBefore.items.find(
      (item) =>
        item.product.id === payload.productId &&
        (payload.variantId ? item.variantId === payload.variantId : item.size.toLowerCase() === payload.size.toLowerCase()),
    )
    const cartItemId = existing?.id

    if (cartItemId != null && existing != null) {
      const { data: updated } = await api.put(endpoints.cartItem(cartItemId), {
        quantity: existing.quantity + payload.quantity,
      })
      return mapCart(updated)
    }

    const { data: created } = await api.post(endpoints.cart, {
      product_id: payload.productId,
      variant_id: payload.variantId,
      size: payload.size,
      quantity: payload.quantity,
    })
    return mapCart(created)
  },
  addProduct: async (product: Product, quantity = 1): Promise<Cart> => {
    return CartService.add({
      productId: product.id,
      size: 'Standard',
      quantity,
    })
  },
  update: async (id: ID, payload: { quantity: number }): Promise<Cart> => {
    if (!hasToken()) {
      let next = getGuestItems().map((item) =>
        item.id === id ? { ...item, quantity: payload.quantity } : item,
      )
      next = next.filter((item) => item.quantity > 0)
      persistGuestItems(next)
      return guestCartToState(next)
    }

    const { data } = await api.put(endpoints.cartItem(id), payload)
    return mapCart(data)
  },
  delete: async (id: ID): Promise<Cart> => {
    if (!hasToken()) {
      const next = getGuestItems().filter((item) => item.id !== id)
      persistGuestItems(next)
      return guestCartToState(next)
    }

    const { data } = await api.delete(endpoints.cartItem(id))
    return mapCart(data)
  },
  clear: async (): Promise<void> => {
    if (!hasToken()) {
      clearGuestCart()
      return
    }
    const { data } = await api.get(endpoints.cart)
    const cart = mapCart(data)
    await Promise.all(
      cart.items.map((item) => api.delete(endpoints.cartItem(item.id))),
    )
  },
  checkout: async (payload: {
    addressId: ID
    note?: string | null
    couponCode?: string | null
  }): Promise<Order> => {
    if (!hasToken()) {
      throw new Error('Please log in to place your order')
    }
    const { data } = await api.post(endpoints.checkout, toCheckoutPayload(payload))
    return mapOrder(data)
  },
}