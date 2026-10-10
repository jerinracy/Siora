import { useState, type FormEvent } from 'react'
import { AddressService } from '../../api/services/AddressService'
import { useAddressBook } from '../../hooks/useAddressBook'
import { useDivisions } from '../../hooks/useDivisions'
import { SavedAddress } from '../../types/models'
import { extractCartError } from '../../utils/cartPurchase'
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
import { useToast } from '../../context/ToastContext'
import { AddressFormFields } from './AddressFormFields'
import { Button } from '../ui/Button'
import { MaterialIcon } from '../ui/MaterialIcon'

type FormMode = { kind: 'closed' } | { kind: 'create' } | { kind: 'edit'; address: SavedAddress }

/**
 * Settings → Address Book.
 *
 * A full page section with no modal: adding and editing happen inline in the
 * list, so the customer never loses their place. The fields and validation are
 * the same ones the checkout modal uses - only the presentation differs.
 */
export function AddressBookSection() {
  const { notify } = useToast()
  const book = useAddressBook()
  const geo = useDivisions()

  const [mode, setMode] = useState<FormMode>({ kind: 'closed' })
  const [values, setValues] = useState<AddressFormValues>(EMPTY_ADDRESS_FORM)
  const [errors, setErrors] = useState<AddressFormErrors>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const openCreate = () => {
    setValues(EMPTY_ADDRESS_FORM)
    setErrors({})
    setFormError(null)
    setMode({ kind: 'create' })
  }

  const openEdit = (address: SavedAddress) => {
    setValues(valuesFromAddress(address))
    setErrors({})
    setFormError(null)
    setMode({ kind: 'edit', address })
  }

  const closeForm = () => {
    setMode({ kind: 'closed' })
    setErrors({})
    setFormError(null)
  }

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    setFormError(null)

    const validation = validateAddressForm(values, geo.divisions)
    setErrors(validation)
    if (Object.keys(validation).length > 0) return

    setSaving(true)
    try {
      const payload = toAddressInput(values)
      const saved =
        mode.kind === 'edit'
          ? await AddressService.update(mode.address.id, payload)
          : await AddressService.create(payload)

      book.setAddresses(
        mode.kind === 'edit'
          ? book.addresses.map((item) => (item.id === saved.id ? saved : item))
          : [...book.addresses, saved],
      )
      closeForm()
      notify(mode.kind === 'edit' ? 'Address updated.' : 'Address saved.', 'success')
    } catch (error) {
      setFormError(extractCartError(error, 'Could not save the address. Please try again.'))
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (address: SavedAddress) => {
    if (await book.remove(address)) notify('Address deleted.', 'success')
  }

  const renderForm = () => (
    <form
      onSubmit={handleSubmit}
      className="mb-6 rounded-2xl border border-champagne-gold bg-[#fdf8ef] p-5 sm:p-6"
    >
      <div className="mb-5 flex items-start justify-between gap-4 border-b border-champagne-gold/30 pb-4">
        <div>
          <h3 className="font-semibold text-onyx-black">
            {mode.kind === 'edit' ? 'Edit address' : 'New delivery address'}
          </h3>
          <p className="mt-1 text-sm text-on-surface-variant">
            The delivery charge follows the district you pick.
          </p>
        </div>
      </div>

      <AddressFormFields
        values={values}
        errors={errors}
        divisions={geo.divisions}
        onChange={(patch) => setValues((current) => ({ ...current, ...patch }))}
        disabled={saving}
        divisionsError={geo.error}
        onRetryDivisions={geo.refetch}
        showDefaultOption={book.addresses.length > 0}
      />

      {formError ? (
        <p
          className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          role="alert"
        >
          {formError}
        </p>
      ) : null}

      <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <Button type="button" variant="secondary" disabled={saving} onClick={closeForm}>
          Cancel
        </Button>
        <Button type="submit" disabled={saving}>
          {saving ? 'Saving...' : 'Save Address'}
        </Button>
      </div>
    </form>
  )

  return (
    <div>
      <div className="mb-6 flex flex-col gap-4 border-b border-outline-variant/30 pb-6 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-headline-md text-xl font-semibold tracking-tight text-onyx-black md:text-2xl">
            Address Book
          </h2>
          <p className="mt-1 text-sm text-on-surface-variant">
            Save delivery addresses and pick your default for faster checkout.
          </p>
        </div>
        {mode.kind === 'closed' ? (
          <Button
            type="button"
            className="h-11 self-start px-6"
            disabled={book.loading}
            onClick={openCreate}
          >
            {book.loading ? 'Loading...' : 'Add New Address'}
          </Button>
        ) : null}
      </div>

      {mode.kind !== 'closed' ? renderForm() : null}

      {book.loadError ? (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm font-medium text-red-800">
          <span>{book.loadError}</span>
          <button
            type="button"
            className="font-semibold underline underline-offset-4"
            onClick={() => void book.refresh()}
          >
            Retry
          </button>
        </div>
      ) : null}

      {book.loading && book.addresses.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-stone-300 px-4 py-10 text-center text-sm text-stone-500">
          Loading your addresses...
        </p>
      ) : book.addresses.length === 0 && !book.loadError ? (
        <div className="rounded-2xl border border-dashed border-stone-300 px-6 py-12 text-center">
          <MaterialIcon name="local_shipping" className="mb-3 text-[32px] text-champagne-gold" />
          <p className="text-base font-semibold text-stone-800">No delivery address saved yet.</p>
          <p className="mx-auto mt-2 max-w-md text-sm text-stone-500">
            Add your first address and we will use it automatically at checkout.
          </p>
          <Button type="button" className="mt-6" onClick={openCreate}>
            Add New Address
          </Button>
        </div>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2">
          {book.addresses.map((address) => {
            const confirming = book.confirmDeleteId === address.id
            const busy = book.pendingId === address.id
            const editing = mode.kind === 'edit' && mode.address.id === address.id

            return (
              <li
                key={String(address.id)}
                className={`flex flex-col rounded-2xl border p-5 transition ${
                  address.isDefault
                    ? 'border-champagne-gold bg-[#fdf8ef]'
                    : 'border-outline-variant/40 bg-pure-white hover:border-champagne-gold/60'
                }`}
              >
                <div className="flex flex-1 flex-col">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-semibold text-onyx-black">{address.fullName}</p>
                    {address.isDefault ? (
                      <span className="rounded-full bg-champagne-gold/15 px-2.5 py-0.5 text-[11px] font-medium uppercase tracking-wider text-[#8a6d24]">
                        Default
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-2 text-sm text-on-surface-variant">{address.addressLine}</p>
                  <p className="text-sm text-on-surface-variant">
                    {[formatAddressLocality(address), address.postalCode].filter(Boolean).join(' ')}
                  </p>
                  <p className="mt-2 text-sm text-on-surface-variant">{address.phone}</p>
                  <p className="mt-1 inline-flex w-fit items-center gap-1 rounded-full bg-surface-container-low px-2.5 py-1 text-xs font-medium text-on-surface-variant">
                    <MaterialIcon name="local_shipping" className="text-[14px] text-champagne-gold" />
                    {deliveryAreaLabel(address.deliveryArea)}
                  </p>
                </div>

                <div className="mt-5 flex flex-wrap items-center gap-4 border-t border-outline-variant/30 pt-4 text-sm">
                  <button
                    type="button"
                    disabled={busy || editing}
                    className="font-medium text-onyx-black underline-offset-4 hover:text-champagne-gold hover:underline disabled:opacity-50"
                    onClick={() => openEdit(address)}
                  >
                    {editing ? 'Editing...' : 'Edit'}
                  </button>
                  {!address.isDefault ? (
                    <button
                      type="button"
                      disabled={busy}
                      className="font-medium text-on-surface-variant underline-offset-4 hover:text-onyx-black hover:underline disabled:opacity-50"
                      onClick={() => void book.setDefault(address)}
                    >
                      Set as default
                    </button>
                  ) : null}

                  {confirming ? (
                    <span className="flex items-center gap-2">
                      <span className="text-on-surface-variant">Delete?</span>
                      <button
                        type="button"
                        disabled={busy}
                        className="font-semibold text-error underline-offset-4 hover:underline disabled:opacity-50"
                        onClick={() => void handleDelete(address)}
                      >
                        Confirm
                      </button>
                      <button
                        type="button"
                        className="font-medium text-stone-500 underline-offset-4 hover:underline"
                        onClick={() => book.setConfirmDeleteId(null)}
                      >
                        Cancel
                      </button>
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={busy}
                      className="font-medium text-stone-500 underline-offset-4 transition hover:text-error hover:underline disabled:opacity-50"
                      onClick={() => book.setConfirmDeleteId(address.id)}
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
    </div>
  )
}