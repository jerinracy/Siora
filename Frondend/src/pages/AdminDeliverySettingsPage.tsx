import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { DeliveryChargeService } from '../api/services/DeliveryChargeService'
import { LoadingState, StateView } from '../components/common/StateView'
import { useApiQuery } from '../hooks/useApiQuery'
import { DeliveryCharges } from '../types/models'
import { deliveryAreaLabel } from '../utils/deliveryQuote'

const fieldClassName =
  'w-full rounded-2xl border border-slate-300 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-slate-400 focus:bg-white dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100 dark:focus:border-slate-700 dark:focus:bg-slate-900'

type StatusMessage = { type: 'success' | 'error'; message: string }

function StatusBanner({ status }: { status: StatusMessage | null }) {
  if (!status) return null

  return (
    <div
      className={`mb-6 rounded-2xl border p-4 text-sm font-medium ${
        status.type === 'success'
          ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
          : 'border-red-200 bg-red-50 text-red-800'
      }`}
      role="status"
    >
      {status.message}
    </div>
  )
}

interface ChargeFormProps {
  charges: DeliveryCharges
  onSaved: (charges: DeliveryCharges) => void
  status: StatusMessage | null
  onStatusChange: (status: StatusMessage | null) => void
}

function DeliveryChargeForm({ charges, onSaved, status, onStatusChange }: ChargeFormProps) {
  const [inside, setInside] = useState(() => String(charges.insideDhakaCharge))
  const [outside, setOutside] = useState(() => String(charges.outsideDhakaCharge))
  const [threshold, setThreshold] = useState(() => String(charges.freeShippingMinSubtotal))

  const saveMutation = useMutation({
    mutationFn: () =>
      DeliveryChargeService.update({
        insideDhakaCharge: Number(inside),
        outsideDhakaCharge: Number(outside),
        freeShippingMinSubtotal: threshold.trim() === '' ? undefined : Number(threshold),
      }),
    onSuccess: (saved) => {
      setInside(String(saved.insideDhakaCharge))
      setOutside(String(saved.outsideDhakaCharge))
      setThreshold(String(saved.freeShippingMinSubtotal))
      onStatusChange({ type: 'success', message: 'Delivery charges saved.' })
      onSaved(saved)
    },
    onError: () =>
      onStatusChange({
        type: 'error',
        message: 'Could not save the delivery charges. Please try again.',
      }),
  })

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    onStatusChange(null)

    const insideValue = Number(inside)
    const outsideValue = Number(outside)
    if (inside.trim() === '' || Number.isNaN(insideValue) || insideValue < 0) {
      onStatusChange({ type: 'error', message: 'Enter a valid non-negative inside Dhaka charge.' })
      return
    }
    if (outside.trim() === '' || Number.isNaN(outsideValue) || outsideValue < 0) {
      onStatusChange({ type: 'error', message: 'Enter a valid non-negative outside Dhaka charge.' })
      return
    }
    if (threshold.trim() !== '' && Number(threshold) < 0) {
      onStatusChange({ type: 'error', message: 'The free delivery threshold cannot be negative.' })
      return
    }

    saveMutation.mutate()
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="grid gap-6 rounded-[32px] border border-slate-300 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-950 lg:grid-cols-[1fr_20rem] lg:items-start"
    >
      <div>
        <h2 className="text-xl font-semibold tracking-tight text-slate-950 dark:text-slate-100">
          Charges by delivery area
        </h2>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Amounts are in BDT and are charged per order, below the free delivery threshold.
        </p>

        <StatusBanner status={status} />

        <div className="grid gap-6 sm:grid-cols-2">
          <label className="block">
            <span className="mb-2 block text-xs font-semibold uppercase tracking-[0.15em] text-slate-600 dark:text-slate-400">
              {deliveryAreaLabel('inside_dhaka')}
            </span>
            <input
              className={fieldClassName}
              type="number"
              min="0"
              step="0.01"
              inputMode="decimal"
              value={inside}
              onChange={(event) => setInside(event.target.value)}
            />
          </label>

          <label className="block">
            <span className="mb-2 block text-xs font-semibold uppercase tracking-[0.15em] text-slate-600 dark:text-slate-400">
              {deliveryAreaLabel('outside_dhaka')}
            </span>
            <input
              className={fieldClassName}
              type="number"
              min="0"
              step="0.01"
              inputMode="decimal"
              value={outside}
              onChange={(event) => setOutside(event.target.value)}
            />
          </label>
        </div>

        <label className="mt-6 block max-w-xs">
          <span className="mb-2 block text-xs font-semibold uppercase tracking-[0.15em] text-slate-600 dark:text-slate-400">
            Free delivery above (BDT)
          </span>
          <input
            className={fieldClassName}
            type="number"
            min="0"
            step="0.01"
            inputMode="decimal"
            value={threshold}
            onChange={(event) => setThreshold(event.target.value)}
          />
          <span className="mt-2 block text-xs text-slate-600 dark:text-slate-400">
            Set to 0 to make delivery free on every order.
          </span>
        </label>

        <button
          type="submit"
          disabled={saveMutation.isPending}
          className="mt-8 inline-flex h-12 items-center justify-center rounded-3xl bg-slate-950 px-6 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-slate-200"
        >
          {saveMutation.isPending ? 'Saving...' : 'Save charges'}
        </button>
      </div>

      <aside className="rounded-3xl bg-slate-50 p-5 dark:bg-slate-900">
        <h3 className="text-sm font-semibold uppercase tracking-[0.18em] text-slate-950 dark:text-slate-100">
          Checkout preview
        </h3>
        <dl className="mt-4 space-y-3 text-sm">
          <div className="flex items-center justify-between gap-4">
            <dt className="text-slate-600 dark:text-slate-400">Inside Dhaka</dt>
            <dd className="font-semibold text-slate-950 dark:text-slate-100">
              {inside.trim() === '' ? '—' : `৳${inside}`}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-4">
            <dt className="text-slate-600 dark:text-slate-400">Outside Dhaka</dt>
            <dd className="font-semibold text-slate-950 dark:text-slate-100">
              {outside.trim() === '' ? '—' : `৳${outside}`}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-4 border-t border-slate-300 pt-3 dark:border-slate-800">
            <dt className="text-slate-600 dark:text-slate-400">Free delivery above</dt>
            <dd className="font-semibold text-slate-950 dark:text-slate-100">
              {threshold.trim() === '' ? '—' : `৳${threshold}`}
            </dd>
          </div>
        </dl>
      </aside>
    </form>
  )
}

/**
 * Delivery Charges — the admin source of truth for checkout pricing.
 *
 * Checkout reads these amounts from `GET /delivery-charges`, so saving here is
 * all it takes for the storefront to quote the new prices.
 */
export function AdminDeliverySettingsPage() {
  const queryClient = useQueryClient()
  // Kept above the form so a save's success banner survives the remount caused
  // by the form's `key` changing when the refreshed values arrive.
  const [status, setStatus] = useState<StatusMessage | null>(null)
  const chargesQuery = useApiQuery({
    queryKey: ['delivery-charges'],
    queryFn: () => DeliveryChargeService.getForAdmin(),
  })

  if (chargesQuery.isLoading) return <LoadingState />

  if (chargesQuery.isError) {
    return (
      <StateView
        title="Could not load delivery charges"
        description="The delivery configuration could not be read from the API."
        actionLabel="Retry"
        onAction={() => void chargesQuery.refetch()}
        icon="error"
      />
    )
  }

  const charges = chargesQuery.data
  if (!charges) return <LoadingState />

  return (
    <div className="mx-auto max-w-container-max space-y-6">
      <section className="rounded-[32px] border border-slate-300 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-950">
        <div>
          <p className="text-sm uppercase tracking-[0.35em] text-slate-600 dark:text-slate-400">
            Checkout pricing
          </p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-950 dark:text-slate-100">
            Delivery charges
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-slate-600 dark:text-slate-400">
            Customers see these exact amounts on the checkout page. Orders are always priced
            server-side, so a stale browser tab can never change what an order costs.
          </p>
        </div>
      </section>

      <DeliveryChargeForm
        key={`${charges.insideDhakaCharge}-${charges.outsideDhakaCharge}-${charges.freeShippingMinSubtotal}`}
        charges={charges}
        onSaved={() => void queryClient.invalidateQueries({ queryKey: ['delivery-charges'] })}
        onStatusChange={setStatus}
        status={status}
      />
    </div>
  )
}