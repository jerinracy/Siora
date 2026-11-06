import { FormEvent, useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { Percent, X } from 'lucide-react'

export type CouponDiscountType = 'Percentage' | 'Fixed'
export type CouponStatus = 'Active' | 'Inactive'

export interface Coupon {
  id: number
  code: string
  discount: string
  type: CouponDiscountType
  uses: string
  activeDate: string
  expiry: string
  status: CouponStatus
}

export interface CouponFormValues {
  code: string
  discountType: CouponDiscountType
  discountValue: string
  status: CouponStatus
  activeDate: string
  expiryDate: string
}

interface AddCouponModalProps {
  open: boolean
  onClose: () => void
  onSubmit: (coupon: Coupon) => void
  existingCoupons: Coupon[]
}

const emptyForm: CouponFormValues = {
  code: '',
  discountType: 'Percentage',
  discountValue: '',
  status: 'Active',
  activeDate: '',
  expiryDate: '',
}

const fieldClassName =
  'w-full rounded-2xl border border-slate-300 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-slate-400 focus:bg-white dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100 dark:focus:border-slate-700 dark:focus:bg-slate-900'

function buildCoupon(values: CouponFormValues, existingCoupons: Coupon[]): Coupon {
  const nextId =
    existingCoupons.reduce((max, coupon) => Math.max(max, coupon.id), 0) + 1
  const discountValue = Number(values.discountValue)
  const discount =
    values.discountType === 'Percentage' ? `${discountValue}%` : `৳${discountValue}`

  return {
    id: nextId,
    code: values.code.trim().toUpperCase(),
    discount,
    type: values.discountType,
    uses: '0 / 100',
    activeDate: values.activeDate,
    expiry: values.expiryDate,
    status: values.status,
  }
}

export function AddCouponModal({ open, onClose, onSubmit, existingCoupons }: AddCouponModalProps) {
  const [form, setForm] = useState<CouponFormValues>(emptyForm)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return

    function handleEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose()
    }

    document.addEventListener('keydown', handleEscape)
    document.body.style.overflow = 'hidden'

    return () => {
      document.removeEventListener('keydown', handleEscape)
      document.body.style.overflow = ''
    }
  }, [open, onClose])

  useEffect(() => {
    if (open) return
    queueMicrotask(() => {
      setForm(emptyForm)
      setError(null)
    })
  }, [open])

  const updateForm = (patch: Partial<CouponFormValues>) => {
    setForm((current) => ({ ...current, ...patch }))
    setError(null)
  }

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    if (!form.code.trim()) {
      setError('Coupon code is required.')
      return
    }

    if (!form.discountValue || Number(form.discountValue) <= 0) {
      setError('Enter a valid discount value.')
      return
    }

    if (form.discountType === 'Percentage' && Number(form.discountValue) > 100) {
      setError('Percentage discount cannot exceed 100%.')
      return
    }

    if (!form.activeDate) {
      setError('Active date is required.')
      return
    }

    if (!form.expiryDate) {
      setError('Expiry date is required.')
      return
    }

    if (form.expiryDate < form.activeDate) {
      setError('Expiry date must be on or after the active date.')
      return
    }

    const duplicateCode = existingCoupons.some(
      (coupon) => coupon.code.toLowerCase() === form.code.trim().toLowerCase()
    )
    if (duplicateCode) {
      setError('A coupon with this code already exists.')
      return
    }

    onSubmit(buildCoupon(form, existingCoupons))
    onClose()
  }

  if (!open) return null

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <button
        type="button"
        aria-label="Close dialog"
        className="absolute inset-0 bg-slate-900/50 backdrop-blur-sm"
        onClick={onClose}
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="add-coupon-title"
        className="relative flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-[32px] border border-slate-300 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-950"
      >
        <div className="flex items-start justify-between border-b border-slate-300 px-6 py-5 dark:border-slate-800 sm:px-8">
          <div>
            <p className="text-sm uppercase tracking-[0.35em] text-slate-600 dark:text-slate-400">New coupon</p>
            <h2 id="add-coupon-title" className="mt-2 text-2xl font-semibold tracking-tight text-slate-950 dark:text-slate-100">
              Create coupon
            </h2>
          </div>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full text-slate-600 transition hover:bg-slate-200 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto px-6 py-6 sm:px-8">
          <div className="grid gap-5">
            <label className="block">
              <span className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300">Code</span>
              <input
                className={fieldClassName}
                placeholder="e.g. SIORA15"
                value={form.code}
                onChange={(event) => updateForm({ code: event.target.value.toUpperCase() })}
              />
            </label>

            <div>
              <span className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300">Discount type</span>
              <div className="mb-4 inline-flex rounded-2xl border border-slate-300 bg-slate-50 p-1 dark:border-slate-800 dark:bg-slate-900">
                <button
                  type="button"
                  onClick={() => updateForm({ discountType: 'Percentage' })}
                  className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium transition ${
                    form.discountType === 'Percentage'
                      ? 'bg-white text-slate-950 shadow-sm dark:bg-slate-800 dark:text-slate-100'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  <Percent size={16} />
                  Percentage
                </button>
                <button
                  type="button"
                  onClick={() => updateForm({ discountType: 'Fixed' })}
                  className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium transition ${
                    form.discountType === 'Fixed'
                      ? 'bg-white text-slate-950 shadow-sm dark:bg-slate-800 dark:text-slate-100'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Fixed amount
                </button>
              </div>
              <label className="block">
                <span className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300">
                  {form.discountType === 'Percentage' ? 'Percentage value' : 'Fixed amount'}
                </span>
                <input
                  className={fieldClassName}
                  type="number"
                  min="0"
                  step={form.discountType === 'Percentage' ? '1' : '0.01'}
                  placeholder={form.discountType === 'Percentage' ? '15' : '50'}
                  value={form.discountValue}
                  onChange={(event) => updateForm({ discountValue: event.target.value })}
                />
              </label>
            </div>

            <label className="block">
              <span className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300">Status</span>
              <select
                className={fieldClassName}
                value={form.status}
                onChange={(event) => updateForm({ status: event.target.value as CouponStatus })}
              >
                <option value="Active">Active</option>
                <option value="Inactive">Inactive</option>
              </select>
            </label>

            <div className="grid gap-5 sm:grid-cols-2">
              <label className="block">
                <span className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300">Active date</span>
                <input
                  className={fieldClassName}
                  type="date"
                  value={form.activeDate}
                  onChange={(event) => updateForm({ activeDate: event.target.value })}
                />
              </label>

              <label className="block">
                <span className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300">Expired date</span>
                <input
                  className={fieldClassName}
                  type="date"
                  value={form.expiryDate}
                  onChange={(event) => updateForm({ expiryDate: event.target.value })}
                />
              </label>
            </div>
          </div>

          {error && <p className="mt-5 text-sm text-red-600 dark:text-red-400">{error}</p>}

          <div className="mt-8 flex flex-col-reverse gap-3 border-t border-slate-300 pt-6 dark:border-slate-800 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-12 items-center justify-center rounded-3xl border border-slate-300 bg-white px-6 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="inline-flex h-12 items-center justify-center rounded-3xl bg-slate-950 px-6 text-sm font-semibold text-white transition hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-slate-200"
            >
              Create coupon
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  )
}

export function getCouponDisplayStatus(coupon: Coupon): 'Active' | 'Expired' | 'Inactive' {
  const today = new Date().toISOString().slice(0, 10)
  if (coupon.expiry < today) return 'Expired'
  if (coupon.status === 'Inactive') return 'Inactive'
  if (coupon.activeDate > today) return 'Inactive'
  return 'Active'
}
