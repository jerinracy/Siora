import { isAxiosError } from 'axios'
import { useMemo, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { CartService } from '../api/services/CartService'
import { AddressModal } from '../components/common/AddressModal'
import { StateView } from '../components/common/StateView'
import { Button } from '../components/ui/Button'
import { MaterialIcon } from '../components/ui/MaterialIcon'
import { SmartImage } from '../components/ui/SmartImage'
import { CHECKOUT_DRAFT_KEY } from '../constants/storage'
import { useAddressBook } from '../hooks/useAddressBook'
import { useAuth } from '../context/AuthContext'
import { useCart } from '../context/CartContext'
import { CartItem, ID, SavedAddress } from '../types/models'
import { formatAddressLocality } from '../utils/addressForm'
import { resolveSelectedAddress } from '../utils/addressSelection'
import { extractCartError } from '../utils/cartPurchase'
import {
  checkoutTotalFor,
  deliveryAreaLabel,
  deliveryChargeFor,
} from '../utils/deliveryQuote'
import { formatCurrency } from '../utils/format'

const LOGIN_REQUIRED_MESSAGE = 'Please log in to your account to place an order.'

function readCheckoutNote(): string {
  try {
    const stored = sessionStorage.getItem(CHECKOUT_DRAFT_KEY)
    const parsed = stored ? JSON.parse(stored) : null
    return typeof parsed?.note === 'string' ? parsed.note : ''
  } catch {
    return ''
  }
}

function saveCheckoutNote(note: string) {
  try {
    sessionStorage.setItem(CHECKOUT_DRAFT_KEY, JSON.stringify({ note }))
  } catch {
    return
  }
}

function clearCheckoutDraft() {
  try {
    sessionStorage.removeItem(CHECKOUT_DRAFT_KEY)
  } catch {
    return
  }
}

/* ── Checkout visual system ───────────────────────────────────────────────
   One spacing scale and one type scale, declared once so the address panel,
   the summary and every action stay in step. Card, control and action styles
   live here rather than being repeated inline. */

const cardClass =
  'rounded-2xl border border-[#e9e1d3] bg-pure-white shadow-[0_1px_2px_rgba(17,17,17,0.04)]'
const cardBodyClass = 'p-4 sm:p-5 lg:p-6'
const sectionTitleClass = 'font-headline-md text-[19px] leading-tight text-onyx-black md:text-[21px]'
const mutedLabelClass = 'text-[12px] text-stone-500'
const errorClass =
  'rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-[13px] leading-relaxed text-red-700'

/** Outlined secondary control: neutral, quiet, clearly below the gold primary. */
const outlineButtonClass =
  'inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-[#ded4c2] bg-pure-white px-3.5 text-[11.5px] font-medium uppercase tracking-[0.14em] text-onyx-black transition-colors duration-200 hover:border-champagne-gold hover:text-[#8a6d24] active:bg-[#faf5ec] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-champagne-gold/70 focus-visible:ring-offset-2'

/** Weightless text action for lightweight, in-context operations. */
const textActionClass =
  'inline-flex items-center gap-1.5 rounded-sm text-[13px] font-medium text-stone-600 transition-colors duration-200 hover:text-onyx-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-champagne-gold/70 focus-visible:ring-offset-2'

const textareaClass =
  'w-full resize-y rounded-lg border border-[#e5ded1] bg-[#fdfcf9] px-3.5 py-2.5 text-[14px] leading-relaxed text-onyx-black outline-none transition placeholder:text-stone-400 hover:border-[#d8cfbe] focus:border-champagne-gold focus:ring-1 focus:ring-champagne-gold'

/**
 * Cart line image. Product photos are optional and can 404, so a missing or
 * broken source falls back to a brand monogram rather than a broken-image
 * glyph - the fallback is a designed state, not an error state.
 */
function SummaryThumbnail({ item }: { item: CartItem }) {
  const source = item.variant?.imageUrl || item.product.imageUrl
  const monogram = (item.product.brand || item.product.name || 'Siora').trim().charAt(0) || 'S'

  const fallback = (
    <span
      aria-hidden="true"
      className="flex h-full w-full items-center justify-center rounded-lg bg-gradient-to-br from-[#f6efe3] to-[#e9dcc6] text-[17px] font-semibold uppercase text-[#a8843f]"
    >
      {monogram}
    </span>
  )

  if (!source) {
    return (
      <span
        aria-hidden="true"
        className="flex h-16 w-16 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-[#f6efe3] to-[#e9dcc6] text-[17px] font-semibold uppercase text-[#a8843f]"
      >
        {monogram}
      </span>
    )
  }

  return (
    <SmartImage
      alt={item.product.name}
      className="h-16 w-16 shrink-0 rounded-lg border border-[#eee7da]"
      fallback={fallback}
      imgClassName="h-full w-full object-cover"
      src={source}
    />
  )
}

function SummaryRow({
  label,
  hint,
  value,
  muted = false,
}: {
  label: string
  hint?: string
  value: string
  muted?: boolean
}) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-[7px]">
      <span className="text-[13px] text-stone-600">
        {label}
        {hint ? <span className="text-stone-400"> ({hint})</span> : null}
      </span>
      <span
        className={`whitespace-nowrap text-[13px] font-medium tabular-nums ${
          muted ? 'text-stone-400' : 'text-onyx-black'
        }`}
      >
        {value}
      </span>
    </div>
  )
}

export function CheckoutPage() {
  const navigate = useNavigate()
  const { isAuthenticated, isLoading: authLoading } = useAuth()
  const { items, subtotal, discount, refreshCart, isLoading: cartLoading } = useCart()
  const book = useAddressBook()

  const [note, setNote] = useState(readCheckoutNote)
  const [formError, setFormError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  // The address the customer picked; the auto-selection rules below fill in the
  // rest, so this only records deliberate choices.
  const [chosenAddressId, setChosenAddressId] = useState<ID | null>(null)
  // Checkout is the only place the address modal is used; Settings edits inline.
  const [addressModal, setAddressModal] = useState<{
    open: boolean
    tab: 'list' | 'form'
    editing: SavedAddress | null
  }>({ open: false, tab: 'list', editing: null })

  const openAddressModal = (tab: 'list' | 'form', editing: SavedAddress | null = null) => {
    setAddressModal({ open: true, tab, editing })
  }

  const addresses = book.addresses
  const charges = book.charges

  // None saved -> empty state; exactly one -> that address; a default exists ->
  // the default; several with no default -> the customer must choose.
  const selectedAddress = useMemo(
    () => resolveSelectedAddress(addresses, chosenAddressId),
    [addresses, chosenAddressId],
  )

  // The backend derives the delivery zone from the address's division. An
  // address saved before the division field existed cannot be priced, so it is
  // never charged a guessed rate - the customer is asked to complete it.
  const deliveryArea = selectedAddress?.division ? selectedAddress.deliveryArea : null
  const charge =
    charges && deliveryArea ? deliveryChargeFor(charges, deliveryArea, subtotal - discount) : 0
  const total =
    charges && deliveryArea ? checkoutTotalFor(charges, deliveryArea, subtotal, discount) : 0

  const isChecking = authLoading || cartLoading || book.loading
  const missingDivision = selectedAddress !== null && !selectedAddress.division

  const canPlaceOrder =
    !isChecking &&
    !submitting &&
    items.length > 0 &&
    charges !== null &&
    selectedAddress !== null &&
    deliveryArea !== null

  const handleSelectAddress = (address: SavedAddress | null) => {
    setChosenAddressId(address?.id ?? null)
  }

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    setFormError(null)

    if (!isAuthenticated) {
      navigate('/login', { state: { from: '/checkout', notice: LOGIN_REQUIRED_MESSAGE } })
      return
    }
    if (items.length === 0) {
      setFormError('Your bag is empty.')
      return
    }
    if (!selectedAddress) {
      setFormError('Choose a delivery address to continue.')
      return
    }
    if (missingDivision) {
      setFormError('This address is missing its division. Please update it.')
      return
    }
    if (!charges) {
      setFormError('Delivery charges are unavailable. Please contact support.')
      return
    }

    saveCheckoutNote(note)
    setSubmitting(true)
    try {
      // Only the delivery *selection* is sent: the recipient details, the zone
      // and the totals are all recomputed server-side from trusted data.
      const order = await CartService.checkout({
        addressId: selectedAddress.id,
        note: note.trim() || null,
      })
      clearCheckoutDraft()
      await refreshCart()
      navigate(`/order-confirmation/${order.id}`, { state: { order } })
    } catch (error) {
      if (isAxiosError(error) && error.response?.status === 401) {
        navigate('/login', { state: { from: '/checkout', notice: LOGIN_REQUIRED_MESSAGE } })
        return
      }
      setFormError(extractCartError(error, 'Could not place order. Please try again.'))
    } finally {
      setSubmitting(false)
    }
  }

  const addressBookModal = (
    <AddressModal
      open={addressModal.open}
      addresses={addresses}
      onAddressesChange={book.setAddresses}
      onClose={() => setAddressModal((current) => ({ ...current, open: false }))}
      onSelect={handleSelectAddress}
      selectedAddressId={selectedAddress?.id ?? null}
      initialTab={addressModal.tab}
      editingAddress={addressModal.editing}
    />
  )

  const itemCountLabel = `${items.length} ${items.length === 1 ? 'item' : 'items'}`

  return (
    <main className="mx-auto max-w-container-max px-margin-mobile pb-14 pt-4 md:px-margin-desktop md:pb-20 md:pt-6">
      <header className="mb-6 md:mb-8">
        <nav aria-label="Breadcrumb" className="mb-2.5">
          <ol className="flex items-center gap-2 text-[11px] font-medium uppercase tracking-[0.18em]">
            <li>
              <Link
                to="/cart"
                className="rounded-sm text-stone-500 transition-colors hover:text-onyx-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-champagne-gold/70 focus-visible:ring-offset-2"
              >
                Bag
              </Link>
            </li>
            <li aria-hidden="true" className="text-stone-400">
              /
            </li>
            <li aria-current="page" className="text-onyx-black">
              Checkout
            </li>
          </ol>
        </nav>

        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2 border-b border-[#e9e1d3] pb-5">
          <h1 className="font-headline-lg text-[30px] leading-[1.1] tracking-tight text-onyx-black md:text-[36px]">
            Checkout
          </h1>
          {!isChecking && items.length > 0 ? (
            <p className={`${mutedLabelClass} pb-1`}>{itemCountLabel} in your bag</p>
          ) : null}
        </div>
      </header>

      {items.length === 0 && !isChecking ? (
        <StateView
          title="Your bag is empty"
          description="Add a fragrance to your bag before checking out."
          actionLabel="Browse products"
          onAction={() => navigate('/products')}
          icon="shopping_bag"
        />
      ) : (
        <form
          onSubmit={handleSubmit}
          className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.62fr)_minmax(0,1fr)] lg:gap-7 xl:gap-8"
        >
          {/* ---------- Delivery address ---------- */}
          <div className="space-y-5">
            <section className={`${cardClass} ${cardBodyClass}`}>
              <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3 border-b border-[#eee7da] pb-4">
                <div>
                  <h2 className={sectionTitleClass}>Delivery address</h2>
                  <p className={`mt-1 ${mutedLabelClass}`}>
                    Where should we deliver your order?
                  </p>
                </div>
                {addresses.length > 0 ? (
                  <button
                    type="button"
                    className={outlineButtonClass}
                    onClick={() => openAddressModal('list')}
                  >
                    <MaterialIcon name="edit_location_alt" className="text-[16px]" />
                    Change address
                  </button>
                ) : null}
              </div>

              {book.loading && addresses.length === 0 ? (
                <p className={`py-5 text-center ${mutedLabelClass}`}>Loading your addresses…</p>
              ) : addresses.length === 0 ? (
                <div className="mt-4 rounded-xl border border-dashed border-[#e2d9c8] bg-[#fdfbf7] px-5 py-7 text-center">
                  <p className="text-[14px] font-medium text-onyx-black">
                    A delivery address is required
                  </p>
                  <p className="mx-auto mt-1.5 max-w-sm text-[13px] leading-relaxed text-stone-500">
                    Add an address once and every future checkout is ready in two taps.
                  </p>
                  <Button type="button" className="mt-4 h-11" onClick={() => openAddressModal('form')}>
                    Add delivery address
                  </Button>
                </div>
              ) : selectedAddress ? (
                <>
                  <div className="mt-4 rounded-xl border border-[#e9e1d3] border-l-2 border-l-champagne-gold bg-[#fdfaf5] px-4 py-3.5">
                    <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-[15px] font-semibold leading-tight text-onyx-black">
                            {selectedAddress.fullName}
                          </p>
                          {selectedAddress.isDefault ? (
                            <span className="rounded-md bg-champagne-gold/15 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#8a6d24]">
                              Default
                            </span>
                          ) : null}
                        </div>
                        <p className="mt-1.5 text-[14px] leading-snug text-stone-700">
                          {selectedAddress.addressLine}
                        </p>
                        <p className="text-[14px] leading-snug text-stone-700">
                          {[formatAddressLocality(selectedAddress), selectedAddress.postalCode]
                            .filter(Boolean)
                            .join(', ')}
                        </p>
                        <p className="mt-1.5 text-[13px] text-stone-500">{selectedAddress.phone}</p>
                      </div>

                      {deliveryArea ? (
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-md bg-[#f2ebe0] px-2 py-1 text-[10.5px] font-medium uppercase tracking-[0.1em] text-[#7a6339]">
                          <MaterialIcon name="local_shipping" className="text-[14px]" />
                          {deliveryAreaLabel(deliveryArea)}
                        </span>
                      ) : null}
                    </div>

                    {missingDivision ? (
                      <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[12.5px] leading-relaxed text-amber-800">
                        This address has no division saved, so the delivery charge cannot be
                        determined. Update it to continue.
                      </p>
                    ) : null}
                  </div>

                  <div className="mt-3.5 flex flex-wrap items-center justify-between gap-x-4 gap-y-2.5">
                    <button
                      type="button"
                      className={textActionClass}
                      onClick={() => openAddressModal('form', selectedAddress)}
                    >
                      <MaterialIcon name="edit" className="text-[15px]" />
                      Edit address
                    </button>
                    <button
                      type="button"
                      className={outlineButtonClass}
                      onClick={() => openAddressModal('form')}
                    >
                      <MaterialIcon name="add" className="text-[16px]" />
                      Add new address
                    </button>
                  </div>
                </>
              ) : (
                <div className="mt-4 rounded-xl border border-dashed border-[#e2d9c8] bg-[#fdfbf7] px-5 py-7 text-center">
                  <p className="text-[14px] font-medium text-onyx-black">
                    Select a delivery address
                  </p>
                  <p className="mx-auto mt-1.5 max-w-sm text-[13px] leading-relaxed text-stone-500">
                    You have {addresses.length} saved addresses but none is set as the default.
                  </p>
                  <Button type="button" className="mt-4 h-11" onClick={() => openAddressModal('list')}>
                    Choose address
                  </Button>
                </div>
              )}
            </section>

            {/* Notes */}
            <section className={`${cardClass} ${cardBodyClass}`}>
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <h2 className={sectionTitleClass}>Order notes</h2>
                <p className={mutedLabelClass}>Optional · for the courier</p>
              </div>
              <textarea
                rows={2}
                maxLength={2000}
                aria-label="Delivery instructions"
                className={`${textareaClass} mt-3.5`}
                placeholder="Leave at the door, call on arrival…"
                value={note}
                onChange={(event) => setNote(event.target.value)}
              />
            </section>
          </div>

          {/* ---------- Order summary ---------- */}
          <aside className="h-fit lg:sticky lg:top-[100px]">
            <section className={`${cardClass} ${cardBodyClass}`}>
              <div className="flex items-baseline justify-between gap-3 border-b border-[#eee7da] pb-3.5">
                <h2 className={sectionTitleClass}>Order summary</h2>
                <p className={mutedLabelClass}>{itemCountLabel}</p>
              </div>

              <ul className="divide-y divide-[#f4eee4]">
                {items.map((item) => (
                  <li className="flex items-start gap-3 py-3.5 first:pt-4" key={String(item.id)}>
                    <SummaryThumbnail item={item} />

                    <div className="min-w-0 flex-1">
                      {item.product.brand ? (
                        <p className="truncate text-[10.5px] font-medium uppercase tracking-[0.16em] text-stone-500">
                          {item.product.brand}
                        </p>
                      ) : null}
                      <p className="mt-0.5 line-clamp-2 break-words text-[14px] font-medium leading-snug text-onyx-black">
                        {item.product.name}
                      </p>
                      <p className="mt-1 text-[12px] text-stone-500">
                        {item.size ? <span>{item.size}</span> : null}
                        {item.size ? <span className="mx-1.5 text-stone-300">·</span> : null}
                        <span>Qty {item.quantity}</span>
                      </p>
                    </div>

                    <p className="shrink-0 whitespace-nowrap text-[14px] font-semibold tabular-nums text-onyx-black">
                      {formatCurrency((item.unitPrice ?? item.product.price) * item.quantity)}
                    </p>
                  </li>
                ))}
              </ul>

              {selectedAddress === null ? (
                <p className="mt-4 flex items-start gap-2 rounded-lg border border-dashed border-[#e2d9c8] bg-[#fdfbf7] px-3.5 py-2.5 text-[12.5px] leading-relaxed text-stone-500">
                  <MaterialIcon name="local_shipping" className="mt-[1px] shrink-0 text-[16px] text-champagne-gold" />
                  <span>Select an address to calculate delivery.</span>
                </p>
              ) : (
                <>
                  <div className="mt-3.5 border-t border-[#eee7da] pt-1">
                    <SummaryRow label="Subtotal" value={formatCurrency(subtotal)} />
                    {discount > 0 ? (
                      <SummaryRow label="Discount" value={`−${formatCurrency(discount)}`} />
                    ) : null}
                    {missingDivision ? (
                      <SummaryRow label="Delivery charge" value="Unavailable" muted />
                    ) : (
                      <SummaryRow
                        label="Delivery charge"
                        hint={deliveryArea ? deliveryAreaLabel(deliveryArea) : undefined}
                        value={charge === 0 ? 'Free' : formatCurrency(charge)}
                      />
                    )}
                  </div>

                  <div className="mt-1.5 flex items-baseline justify-between gap-3 border-t border-[#e6ddcd] pt-3.5">
                    <span className="text-[13px] font-semibold text-onyx-black">Total</span>
                    <span className="text-[20px] font-semibold tabular-nums text-onyx-black">
                      {missingDivision ? '—' : formatCurrency(total)}
                    </span>
                  </div>
                </>
              )}

              {formError ? (
                <p className={`mt-4 ${errorClass}`} role="alert">
                  {formError}
                </p>
              ) : null}

              <Button
                type="submit"
                className="mt-5 h-[50px] w-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-champagne-gold focus-visible:ring-offset-2 active:translate-y-px"
                disabled={!canPlaceOrder}
              >
                {submitting ? 'Placing order…' : isChecking ? 'Preparing checkout' : 'Place Order'}
              </Button>

              <p className="mt-3 text-center text-[12px] leading-relaxed text-stone-500">
                The final total is confirmed by our team before dispatch.
              </p>

              <Link
                to="/cart"
                className="mx-auto mt-2.5 block w-fit text-[13px] font-medium text-stone-600 underline-offset-4 transition-colors hover:text-onyx-black hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-champagne-gold/70 focus-visible:ring-offset-2"
              >
                Back to bag
              </Link>
            </section>
          </aside>
        </form>
      )}

      {addressBookModal}
    </main>
  )
}