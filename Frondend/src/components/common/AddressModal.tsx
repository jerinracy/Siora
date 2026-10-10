import { useEffect, useState, type FormEvent } from 'react'
import { createPortal } from 'react-dom'
import { AddressService } from '../../api/services/AddressService'
import { ID, SavedAddress } from '../../types/models'
import {
  EMPTY_ADDRESS_FORM,
  AddressFormErrors,
  AddressFormValues,
  formatAddressLocality,
  toAddressInput,
  validateAddressForm,
  valuesFromAddress,
} from '../../utils/addressForm'
import { deliveryAreaLabel } from '../../utils/deliveryQuote'
import { useDivisions } from '../../hooks/useDivisions'
import { Button } from '../ui/Button'
import { MaterialIcon } from '../ui/MaterialIcon'
import { AddressFormFields } from './AddressFormFields'

type Tab = 'list' | 'form'

export type AddressModalInitialTab = 'list' | 'form'

interface AddressModalProps {
  open: boolean
  addresses: SavedAddress[]
  onAddressesChange: (addresses: SavedAddress[]) => void
  onClose: () => void
  /** When provided the modal doubles as a picker and calls this on "Use address". */
  onSelect?: (address: SavedAddress | null) => void
  selectedAddressId?: ID | null
  /** Open straight into the form (used by the checkout "Add new address" button). */
  initialTab?: AddressModalInitialTab
  editingAddress?: SavedAddress | null
  title?: string
}

/**
 * Address book modal - checkout only.
 *
 * Settings renders the address form inline instead (see AddressBookSection);
 * this modal exists so checkout can pick, add or edit an address without
 * navigating away. Everything happens in place: writes go through the address
 * API and the updated list is handed back to the parent, so no page reload is
 * ever needed. Saving keeps the modal open on failure with the backend message,
 * and a successful save of a *new* address selects it.
 */
export function AddressModal({ open, ...props }: AddressModalProps) {
  // Mounting the body only while open means each session starts from the state
  // the caller asked for, so a cancelled edit can never leak into the next one.
  if (!open) return null

  return createPortal(<AddressModalBody {...props} />, document.body)
}

function AddressModalBody({
  addresses,
  onAddressesChange,
  onClose,
  onSelect,
  selectedAddressId,
  initialTab = 'list',
  editingAddress = null,
  title,
}: Omit<AddressModalProps, 'open'>) {
  const [tab, setTab] = useState<Tab>(initialTab)
  const [editing, setEditing] = useState<SavedAddress | null>(editingAddress)
  const [values, setValues] = useState<AddressFormValues>(
    () => (editingAddress ? valuesFromAddress(editingAddress) : EMPTY_ADDRESS_FORM),
  )
  const [errors, setErrors] = useState<AddressFormErrors>({})
  const geo = useDivisions()
  const [formError, setFormError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [pendingId, setPendingId] = useState<ID | null>(null)
  const [confirmDeleteId, setConfirmDeleteId] = useState<ID | null>(null)
  const [listError, setListError] = useState<string | null>(null)

  useEffect(() => {
    function handleEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose()
    }

    document.addEventListener('keydown', handleEscape)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', handleEscape)
      document.body.style.overflow = ''
    }
  }, [onClose])

  const openForm = (address: SavedAddress | null) => {
    setEditing(address)
    setValues(address ? valuesFromAddress(address) : EMPTY_ADDRESS_FORM)
    setErrors({})
    setFormError(null)
    setTab('form')
  }

  /** Keep the local list and the parent's list in step after any write. */
  const applyList = (next: SavedAddress[]) => {
    const ordered = [...next].sort((a, b) => {
      if (a.isDefault !== b.isDefault) return a.isDefault ? -1 : 1
      return Number(a.id) - Number(b.id)
    })
    onAddressesChange(ordered)
    return ordered
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setFormError(null)

    const validation = validateAddressForm(values, geo.divisions)
    setErrors(validation)
    if (Object.keys(validation).length > 0) return

    setSaving(true)
    try {
      const payload = toAddressInput(values)
      const saved = editing
        ? await AddressService.update(editing.id, payload)
        : await AddressService.create(payload)

      const others = addresses.filter((address) => address.id !== saved.id)
      // The API promotes the first address to default and honours
      // `is_default`, so the saved flags are the source of truth here.
      applyList([...others, saved])

      if (!editing) {
        // A brand new address is selected immediately so the customer can place
        // the order without a second step.
        onSelect?.(saved)
      }
      // Editing refreshes the entry in place; it never changes which address the
      // order will be delivered to.
      onClose()
    } catch (error) {
      const detail = (error as { response?: { data?: { detail?: unknown } } })?.response
        ?.data?.detail
      setFormError(
        typeof detail === 'string' && detail.trim()
          ? detail
          : 'Could not save the address. Please try again.',
      )
    } finally {
      setSaving(false)
    }
  }

  const handleSetDefault = async (address: SavedAddress) => {
    setPendingId(address.id)
    setListError(null)
    try {
      const updated = await AddressService.setDefault(address.id)
      applyList(
        addresses.map((item) => (item.id === updated.id ? updated : { ...item, isDefault: false })),
      )
      onSelect?.(updated)
    } catch {
      setListError('Could not update the default address.')
    } finally {
      setPendingId(null)
    }
  }

  const handleDelete = async (address: SavedAddress) => {
    setPendingId(address.id)
    setListError(null)
    try {
      await AddressService.delete(address.id)
      const remaining = applyList(addresses.filter((item) => item.id !== address.id))
      setConfirmDeleteId(null)
      // Deleting the address that was selected for this order would leave the
      // checkout pointing at nothing, so fall back to the new default.
      if (onSelect && selectedAddressId === address.id) {
        onSelect(remaining.find((item) => item.isDefault) ?? remaining[0] ?? null)
      }
    } catch {
      setListError('Could not delete the address.')
    } finally {
      setPendingId(null)
    }
  }

  const renderForm = () => (
    <form onSubmit={handleSubmit} className="space-y-5">
      <AddressFormFields
        values={values}
        errors={errors}
        divisions={geo.divisions}
        onChange={(patch) => setValues((current) => ({ ...current, ...patch }))}
        disabled={saving}
        divisionsError={geo.error}
        onRetryDivisions={geo.refetch}
        // With no saved addresses the backend makes the first one the default,
        // so the checkbox would be noise.
        showDefaultOption={addresses.length > 0}
      />

      {formError ? (
        <p
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          role="alert"
        >
          {formError}
        </p>
      ) : null}

      <div className="flex flex-col-reverse gap-3 border-t border-stone-200 pt-5 sm:flex-row sm:justify-end">
        <Button type="button" variant="secondary" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" disabled={saving}>
          {saving ? 'Saving...' : editing ? 'Save changes' : 'Save address'}
        </Button>
      </div>
    </form>
  )

  const renderList = () => (
    <div className="space-y-4">
      {listError ? (
        <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">
          {listError}
        </p>
      ) : null}

      {addresses.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-stone-300 px-4 py-6 text-center text-sm text-stone-500">
          No delivery address saved yet.
        </p>
      ) : (
        <ul className="space-y-3">
          {addresses.map((address) => {
            const selected = String(address.id) === String(selectedAddressId ?? '')
            const busy = pendingId === address.id
            const confirming = confirmDeleteId === address.id

            return (
              <li
                key={String(address.id)}
                className={`rounded-2xl border p-4 transition ${
                  selected
                    ? 'border-champagne-gold bg-[#fdf8ef]'
                    : 'border-stone-200 bg-pure-white hover:border-champagne-gold/60'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-semibold text-stone-900">{address.fullName}</p>
                      {address.isDefault ? (
                        <span className="rounded-full bg-champagne-gold/15 px-2 py-0.5 text-[11px] font-medium uppercase tracking-wider text-[#8a6d24]">
                          Default
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-1 text-sm text-stone-600">{address.addressLine}</p>
                    <p className="text-sm text-stone-600">
                      {[formatAddressLocality(address), address.postalCode]
                        .filter(Boolean)
                        .join(' ')}
                    </p>
                    <p className="mt-0.5 text-xs text-stone-500">
                      Delivery zone: {deliveryAreaLabel(address.deliveryArea)}
                    </p>
                    <p className="mt-1 text-sm text-stone-500">{address.phone}</p>
                  </div>

                  {onSelect ? (
                    <Button
                      type="button"
                      variant={selected ? 'secondary' : 'primary'}
                      disabled={busy}
                      onClick={() => {
                        onSelect(address)
                        onClose()
                      }}
                    >
                      {selected ? 'Selected' : 'Use this'}
                    </Button>
                  ) : null}
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-3 border-t border-stone-200/70 pt-3 text-sm">
                  <button
                    type="button"
                    className="font-medium text-stone-600 underline-offset-4 transition hover:text-onyx-black hover:underline"
                    onClick={() => openForm(address)}
                  >
                    Edit
                  </button>

                  {!address.isDefault ? (
                    <button
                      type="button"
                      className="font-medium text-stone-600 underline-offset-4 transition hover:text-onyx-black hover:underline disabled:opacity-50"
                      disabled={busy}
                      onClick={() => void handleSetDefault(address)}
                    >
                      Set as default
                    </button>
                  ) : null}

                  {confirming ? (
                    <span className="flex items-center gap-2">
                      <span className="text-stone-600">Delete this address?</span>
                      <button
                        type="button"
                        className="font-semibold text-error underline-offset-4 hover:underline disabled:opacity-50"
                        disabled={busy}
                        onClick={() => void handleDelete(address)}
                      >
                        Confirm
                      </button>
                      <button
                        type="button"
                        className="font-medium text-stone-500 underline-offset-4 hover:underline"
                        onClick={() => setConfirmDeleteId(null)}
                      >
                        Cancel
                      </button>
                    </span>
                  ) : (
                    <button
                      type="button"
                      className="font-medium text-stone-500 underline-offset-4 transition hover:text-error hover:underline disabled:opacity-50"
                      disabled={busy}
                      onClick={() => setConfirmDeleteId(address.id)}
                    >
                      Delete
                    </button>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
      )}

      <div className="flex flex-col gap-3 border-t border-stone-200 pt-5 sm:flex-row sm:items-center sm:justify-between">
        <Button type="button" variant="secondary" onClick={() => openForm(null)}>
          Add new address
        </Button>
        <Button type="button" variant="ghost" onClick={onClose}>
          Close
        </Button>
      </div>
    </div>
  )

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-onyx-black/50 p-4 backdrop-blur-sm sm:items-center">
      <button
        type="button"
        aria-label="Close dialog"
        className="absolute inset-0 cursor-default"
        onClick={onClose}
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="address-modal-title"
        className="relative my-auto w-full max-w-xl overflow-hidden rounded-3xl border border-stone-200 bg-pure-white shadow-[0_24px_60px_rgba(17,17,17,0.25)]"
      >
        <div className="flex items-start justify-between gap-4 border-b border-stone-200 px-5 py-4 sm:px-7 sm:py-5">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-[0.25em] text-champagne-gold">Address book</p>
            <h2 id="address-modal-title" className="mt-1 font-headline-md text-xl text-onyx-black sm:text-2xl">
              {title ?? (tab === 'form' ? (editing ? 'Edit address' : 'Add new address') : 'Delivery addresses')}
            </h2>
          </div>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-stone-500 transition hover:bg-stone-100 hover:text-onyx-black"
          >
            <MaterialIcon name="close" className="text-[18px]" />
          </button>
        </div>

        <div className="max-h-[70vh] overflow-y-auto px-5 py-5 sm:px-7 sm:py-6">
          {tab === 'form' ? renderForm() : renderList()}
        </div>
      </div>
    </div>
  )
}