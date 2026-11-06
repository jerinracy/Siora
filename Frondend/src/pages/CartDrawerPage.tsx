import { Link } from 'react-router-dom'
import { Button } from '../components/ui/Button'
import { CheckoutLink } from '../components/auth/AuthGuards'
import { MaterialIcon } from '../components/ui/MaterialIcon'
import { useCart } from '../context/CartContext'
import { formatCurrency } from '../utils/format'
import { SmartImage } from '../components/ui/SmartImage'

export function CartDrawerPage() {
  const { items, total } = useCart()

  return (
    <main className="min-h-screen bg-onyx-black/30 pt-4">
      <aside className="ml-auto flex min-h-[calc(100vh-96px)] w-full max-w-md flex-col bg-pure-white p-6 shadow-2xl">
        <div className="mb-stack-lg flex items-center justify-between border-b border-outline-variant/30 pb-stack-md">
          <h1 className="font-headline-md text-headline-md">Shopping Bag</h1>
          <Link to="/"><MaterialIcon name="close" /></Link>
        </div>
        <div className="flex-1 space-y-stack-lg">
          {items.length === 0 ? (
            <div className="rounded-xl border border-dashed border-stone-300 p-6 text-center text-sm text-stone-500">
              Your bag is empty.
            </div>
          ) : items.map((item) => (
            <article className="flex gap-4" key={item.id}>
              <SmartImage
                alt={item.product.name}
                className="h-28 w-20"
                imgClassName="h-full w-full object-cover"
                src={item.variant?.imageUrl || item.product.imageUrl}
              />
              <div className="flex-1">
                <h2 className="font-label-lg">{item.product.name}</h2>
                <p className="text-sm text-on-surface-variant">{item.size}</p>
                <p className="mt-2 font-medium">{formatCurrency(item.unitPrice ?? item.product.price)}</p>
              </div>
              <span className="text-on-surface-variant">x{item.quantity}</span>
            </article>
          ))}
        </div>
        <div className="border-t border-outline-variant/30 pt-stack-lg">
          <div className="mb-stack-lg flex justify-between font-headline-md text-headline-md"><span>Total</span><span>{formatCurrency(total)}</span></div>
          <CheckoutLink><Button className="w-full">Checkout</Button></CheckoutLink>
        </div>
      </aside>
    </main>
  )
}
