import { Link } from 'react-router-dom'
import { Button } from '../components/ui/Button'
import { CheckoutLink } from '../components/auth/AuthGuards'
import { MaterialIcon } from '../components/ui/MaterialIcon'
import { useCart } from '../context/CartContext'
import { SmartImage } from '../components/ui/SmartImage'
import { formatCurrency } from '../utils/format'

export function CartPage() {
  const { items, subtotal, discount, total, updateQuantity, removeFromCart } = useCart()

  return (
    <main className="mx-auto max-w-6xl px-4 pb-16 pt-4 md:px-6 lg:px-8">
      <div className="mb-6 flex flex-col gap-2 border-b border-stone-200 pb-5 sm:mb-8 sm:flex-row sm:items-end sm:justify-between sm:pb-6">
        <div>
          <p className="mb-1.5 text-xs font-medium uppercase tracking-[0.06em] text-stone-500">Your bag</p>
          <h1 className="text-2xl font-medium tracking-tight text-stone-900 md:text-3xl">Shopping bag</h1>
        </div>
        <span className="text-sm text-stone-500 tabular-nums">{items.length} {items.length === 1 ? 'item' : 'items'}</span>
      </div>

      <div className="grid gap-8 lg:grid-cols-[1fr_360px]">
        <section className="space-y-5">
          {items.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-stone-300 bg-white p-10 text-center">
              <p className="text-lg font-medium text-stone-800">Your bag is empty</p>
              <p className="mt-2 text-sm text-stone-500">Add a fragrance to start building your collection.</p>
              <Link to="/products" className="mt-5 inline-block text-sm font-medium text-champagne-gold underline-offset-4 hover:underline">
                Explore products
              </Link>
            </div>
          ) : items.map((item) => (
            <article
              className="grid grid-cols-[80px_1fr] gap-3.5 rounded-2xl border border-stone-200 bg-white p-3.5 shadow-[0_1px_0_rgba(17,17,17,0.02)] sm:grid-cols-[120px_1fr_auto] sm:gap-4 sm:p-5"
              key={item.id}
            >
              <SmartImage
                alt={item.product.name}
                className="aspect-[3/4] w-20 rounded-xl sm:w-full"
                imgClassName="h-full w-full object-cover"
                src={item.variant?.imageUrl || item.product.imageUrl}
              />

              <div className="min-w-0">
                <div className="flex items-start justify-between gap-2 sm:block">
                  <div>
                    <p className="text-xs font-medium tracking-[0.02em] text-stone-500">{item.product.brand}</p>
                    <h2 className="mt-1 text-base font-medium text-stone-900 sm:mt-1.5 sm:text-lg md:text-xl">{item.product.name}</h2>
                    <div className="mt-1.5 flex items-center gap-2">
                      <span className="inline-block rounded-md bg-stone-100 px-2 py-0.5 text-xs font-medium text-stone-700">
                        {item.size}
                      </span>
                      {item.quantity > 1 && (
                        <span className="text-xs text-stone-400 tabular-nums">
                          {formatCurrency(item.unitPrice ?? item.product.price)} each
                        </span>
                      )}
                    </div>
                  </div>
                  <button
                    className="-mr-2 -mt-1 flex h-10 w-10 items-center justify-center rounded-control text-stone-400 transition-colors hover:bg-stone-100 hover:text-red-500 sm:hidden"
                    aria-label="Remove item"
                    onClick={() => removeFromCart(item.id)}
                    type="button"
                  >
                    <MaterialIcon name="close" className="text-[18px]" />
                  </button>
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 sm:mt-5 sm:justify-start">
                  <div className="inline-flex items-center overflow-hidden rounded-control border border-stone-200 bg-stone-50">
                    <button
                      className="flex h-10 w-10 items-center justify-center text-stone-600 transition-colors hover:bg-stone-100"
                      onClick={() => updateQuantity(item.id, item.quantity - 1)}
                      type="button"
                    >
                      <MaterialIcon name="remove" className="text-[18px]" />
                    </button>
                    <span className="w-9 text-center text-sm font-medium text-stone-700 tabular-nums">{item.quantity}</span>
                    <button
                      className="flex h-10 w-10 items-center justify-center text-stone-600 transition-colors hover:bg-stone-100"
                      onClick={() => updateQuantity(item.id, item.quantity + 1)}
                      type="button"
                    >
                      <MaterialIcon name="add" className="text-[18px]" />
                    </button>
                  </div>

                  <p className="text-sm font-medium text-stone-900 tabular-nums sm:hidden">
                    {formatCurrency((item.unitPrice ?? item.product.price) * item.quantity)}
                  </p>
                </div>
              </div>

              <div className="hidden sm:flex sm:flex-col sm:items-end sm:justify-between">
                <button
                  className="text-stone-400 transition hover:text-red-500"
                  aria-label="Remove item"
                  onClick={() => removeFromCart(item.id)}
                  type="button"
                >
                  <MaterialIcon name="close" className="text-[18px]" />
                </button>
                <div className="text-right">
                  <p className="text-base font-semibold text-stone-900">
                    {formatCurrency((item.unitPrice ?? item.product.price) * item.quantity)}
                  </p>
                  {item.quantity > 1 && (
                    <p className="text-xs text-stone-400">
                      {formatCurrency(item.unitPrice ?? item.product.price)} each
                    </p>
                  )}
                </div>
              </div>
            </article>
          ))}
        </section>

        <aside className="h-fit rounded-2xl border border-stone-200 bg-white p-6 shadow-[0_8px_24px_rgba(17,17,17,0.04)]">
          <h2 className="text-xl font-semibold tracking-tight text-stone-900">Order Summary</h2>

          <div className="mt-6 space-y-3 border-b border-stone-200 pb-5 text-sm text-stone-600">
            <div className="flex justify-between">
              <span>Subtotal</span>
              <span>{formatCurrency(subtotal)}</span>
            </div>
            <div className="flex justify-between">
              <span>Delivery</span>
              <span className="text-stone-500">Calculated at checkout</span>
            </div>
            <div className="flex justify-between">
              <span>Discount</span>
              <span>{formatCurrency(discount)}</span>
            </div>
          </div>

          <div className="mt-5 flex items-center justify-between text-lg font-semibold text-stone-900">
            <span>Total before delivery</span>
            <span>{formatCurrency(total)}</span>
          </div>

          <CheckoutLink className="block">
            <Button className="mt-6 w-full" disabled={items.length === 0}>Checkout</Button>
          </CheckoutLink>
          <Link
            className="mt-4 block text-center text-sm font-medium text-stone-500 transition hover:text-stone-900"
            to="/products"
          >
            Continue shopping
          </Link>
        </aside>
      </div>
    </main>
  )
}
