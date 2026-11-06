import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { MapPin, Sparkles, Truck } from 'lucide-react'
import { DeliveryChargeService } from '../api/services/DeliveryChargeService'
import { LoadingState, StateView } from '../components/common/StateView'
import { useApiQuery } from '../hooks/useApiQuery'
import { DeliveryCharges } from '../types/models'
import { deliveryAreaLabel } from '../utils/deliveryQuote'
import { AdminPageHeader } from '../components/admin/AdminPageHeader'
import { AdminStatCard } from '../components/admin/AdminStatCard'

type StatusMessage = { type: 'success' | 'error'; message: string }

function StatusBanner({ status }: { status: StatusMessage | null }) {
  if (!status) return null

  return (
    <div
      className={`rounded-xl border p-3 text-xs font-semibold ${
        status.type === 'success'
          ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-300'
          : 'border-red-200 bg-red-50 text-red-800 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300'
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
      onStatusChange({ type: 'success', message: 'Delivery charges saved successfully.' })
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
      className="grid gap-4 rounded-xl border border-slate-200/80 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900 sm:p-5 lg:grid-cols-[1fr_18rem] lg:items-start"
    >
      <div className="flex flex-col gap-4">
        <h2 className="text-sm font-bold tracking-tight text-slate-900 dark:text-slate-100 sm:text-base border-b border-slate-100 dark:border-slate-800 pb-2.5">
          Delivery Rate Matrix
        </h2>

        <StatusBanner status={status} />

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-xs">
            <span className="mb-1.5 block font-semibold text-slate-700 dark:text-slate-300">
              {deliveryAreaLabel('inside_dhaka')} (BDT)
            </span>
            <input
              className="w-full rounded-lg border border-slate-200 bg-slate-50/80 px-3 py-2 text-xs text-slate-900 outline-none transition focus:border-champagne-gold focus:bg-white dark:border-slate-800 dark:bg-slate-800/80 dark:text-slate-100 dark:focus:border-champagne-gold dark:focus:bg-slate-800"
              type="number"
              min="0"
              step="0.01"
              inputMode="decimal"
              value={inside}
              onChange={(event) => setInside(event.target.value)}
            />
          </label>

          <label className="block text-xs">
            <span className="mb-1.5 block font-semibold text-slate-700 dark:text-slate-300">
              {deliveryAreaLabel('outside_dhaka')} (BDT)
            </span>
            <input
              className="w-full rounded-lg border border-slate-200 bg-slate-50/80 px-3 py-2 text-xs text-slate-900 outline-none transition focus:border-champagne-gold focus:bg-white dark:border-slate-800 dark:bg-slate-800/80 dark:text-slate-100 dark:focus:border-champagne-gold dark:focus:bg-slate-800"
              type="number"
              min="0"
              step="0.01"
              inputMode="decimal"
              value={outside}
              onChange={(event) => setOutside(event.target.value)}
            />
          </label>
        </div>

        <label className="block max-w-sm text-xs">
          <span className="mb-1.5 block font-semibold text-slate-700 dark:text-slate-300">
            Free Delivery Threshold (BDT)
          </span>
          <input
            className="w-full rounded-lg border border-slate-200 bg-slate-50/80 px-3 py-2 text-xs text-slate-900 outline-none transition focus:border-champagne-gold focus:bg-white dark:border-slate-800 dark:bg-slate-800/80 dark:text-slate-100 dark:focus:border-champagne-gold dark:focus:bg-slate-800"
            type="number"
            min="0"
            step="0.01"
            inputMode="decimal"
            value={threshold}
            onChange={(event) => setThreshold(event.target.value)}
          />
          <span className="mt-1 block text-[10px] text-slate-400">
            Orders above this subtotal qualify for free shipping.
          </span>
        </label>

        <div>
          <button
            type="submit"
            disabled={saveMutation.isPending}
            className="inline-flex items-center justify-center rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-slate-200"
          >
            {saveMutation.isPending ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </div>

      {/* Checkout preview widget */}
      <aside className="rounded-xl border border-slate-200/80 bg-slate-50/80 p-4 dark:border-slate-800 dark:bg-slate-800/60">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-slate-100 pb-2.5 border-b border-slate-200/60 dark:border-slate-700/60">
          Checkout Quote Preview
        </h3>
        <dl className="mt-3 space-y-2.5 text-xs">
          <div className="flex items-center justify-between">
            <dt className="text-slate-600 dark:text-slate-400">Inside Dhaka</dt>
            <dd className="font-bold text-slate-900 dark:text-slate-100">
              {inside.trim() === '' ? '—' : `৳${inside}`}
            </dd>
          </div>
          <div className="flex items-center justify-between">
            <dt className="text-slate-600 dark:text-slate-400">Outside Dhaka</dt>
            <dd className="font-bold text-slate-900 dark:text-slate-100">
              {outside.trim() === '' ? '—' : `৳${outside}`}
            </dd>
          </div>
          <div className="flex items-center justify-between border-t border-slate-200/60 pt-2.5 dark:border-slate-700/60">
            <dt className="text-slate-600 dark:text-slate-400">Free delivery over</dt>
            <dd className="font-bold text-emerald-700 dark:text-emerald-400">
              {threshold.trim() === '' ? '—' : `৳${threshold}`}
            </dd>
          </div>
        </dl>
      </aside>
    </form>
  )
}

export function AdminDeliverySettingsPage() {
  const queryClient = useQueryClient()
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
    <div className="mx-auto flex max-w-container-max flex-col gap-4 pb-8">
      {/* ── Page Header (Clean, no hint text) ─────────────────────────────── */}
      <AdminPageHeader eyebrow="Checkout Pricing" title="Delivery Charges" />

      {/* ── Prominent KPI Cards ───────────────────────────────────────────── */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <AdminStatCard
          label="Inside Dhaka"
          value={`৳${charges.insideDhakaCharge}`}
          variant="purple"
          icon={<MapPin />}
        />
        <AdminStatCard
          label="Outside Dhaka"
          value={`৳${charges.outsideDhakaCharge}`}
          variant="peach"
          icon={<Truck />}
        />
        <AdminStatCard
          label="Free Delivery Above"
          value={`৳${charges.freeShippingMinSubtotal}`}
          variant="green"
          icon={<Sparkles />}
        />
      </div>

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
