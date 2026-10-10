/**
 * Shared helpers behind the Product Details "Add to Bag" and "Buy Now" actions.
 *
 * Kept out of the page component so the ordering rule that matters - the cart
 * write must finish *before* checkout is opened - can be exercised directly.
 */

export interface PurchaseTarget {
  isActive?: boolean
  stock: number
}

/**
 * Pre-flight checks shared by both bag actions. Returns a customer-facing
 * message, or null when the selection can be added. The backend re-validates
 * everything (product existence, active flag, stock) and its message wins if the
 * two ever disagree.
 */
export function validatePurchaseSelection(
  target: PurchaseTarget,
  quantity: number,
): string | null {
  if (target.isActive === false) return 'This fragrance is no longer available.'
  if (target.stock <= 0) return 'This fragrance is currently out of stock.'
  if (quantity > target.stock) {
    return `Only ${target.stock} unit${target.stock === 1 ? '' : 's'} available.`
  }
  return null
}

/** Surface the backend's own message (e.g. "Only 3 available in stock"). */
export function extractCartError(error: unknown, fallback: string): string {
  const response = (error as { response?: { data?: { detail?: unknown } } })?.response
  const detail = response?.data?.detail
  if (typeof detail === 'string' && detail.trim()) return detail
  if (error instanceof Error && error.message.trim() && !(error as { response?: unknown }).response) {
    return error.message
  }
  return fallback
}

interface BuyNowOptions<TCart> {
  /** Adds the item and resolves with the cart that the context has applied. */
  add: () => Promise<TCart>
  /** True when the freshly returned cart really contains the product. */
  contains: (cart: TCart) => boolean
  navigate: () => void
  onError: (message: string) => void
  fallbackMessage: string
}

/**
 * Adds the product to the bag and navigates to checkout only once the cart
 * write has completed and the returned cart contains the product.
 *
 * Never navigates when the add fails or when the cart does not contain the
 * product, so the checkout page can not render an empty or stale bag.
 */
export async function addToCartThenNavigate<TCart>({
  add,
  contains,
  navigate,
  onError,
  fallbackMessage,
}: BuyNowOptions<TCart>): Promise<void> {
  let cart: TCart
  try {
    cart = await add()
  } catch (error) {
    onError(extractCartError(error, fallbackMessage))
    return
  }

  if (!contains(cart)) {
    onError(fallbackMessage)
    return
  }

  navigate()
}
