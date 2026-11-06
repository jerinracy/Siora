import { useEffect, useState, type FormEvent } from 'react'
import { createPortal } from 'react-dom'
import { Layers, X } from 'lucide-react'
import { MediaUploadField } from './MediaUploadField'
import { RichTextEditor } from './RichTextEditor'
import type { ID, Product, ProductVariant } from '../../types/models'

interface VariantModalProps {
  open: boolean
  onClose: () => void
  onSubmit: (variant: Partial<ProductVariant>, productId: ID) => Promise<void> | void
  variant?: ProductVariant | null
  products?: Product[]
  defaultProductId?: ID
  isLoading?: boolean
}

export interface VariantFormValues {
  productId: string
  name: string
  sku: string
  stock: string
  price: string
  compareAtPrice: string
  imageUrl: string
  description: string
  isActive: boolean
}

const emptyForm: VariantFormValues = {
  productId: '',
  name: '',
  sku: '',
  stock: '0',
  price: '',
  compareAtPrice: '',
  imageUrl: '',
  description: '',
  isActive: true,
}

const inputClass =
  'w-full rounded-xl border border-slate-200/80 bg-white px-3.5 py-2.5 text-xs text-slate-900 shadow-2xs outline-none transition focus:border-slate-400 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100'

const labelClass =
  'mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300'

export function VariantModal({
  open,
  onClose,
  onSubmit,
  variant,
  products = [],
  defaultProductId,
  isLoading = false,
}: VariantModalProps) {
  const isEditing = Boolean(variant)
  const [form, setForm] = useState<VariantFormValues>(emptyForm)
  const [error, setError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    if (open) {
      setError(null)
      if (variant) {
        setForm({
          productId: String(variant.productId || defaultProductId || ''),
          name: variant.name || '',
          sku: variant.sku || '',
          stock: String(variant.stock ?? 0),
          price: variant.price !== undefined && variant.price !== null ? String(variant.price) : '',
          compareAtPrice:
            variant.compareAtPrice !== undefined && variant.compareAtPrice !== null
              ? String(variant.compareAtPrice)
              : '',
          imageUrl: variant.imageUrl || '',
          description: variant.description || '',
          isActive: variant.isActive !== false,
        })
      } else {
        setForm({
          ...emptyForm,
          productId: defaultProductId ? String(defaultProductId) : products[0]?.id ? String(products[0].id) : '',
        })
      }
    }
  }, [open, variant, defaultProductId, products])

  const updateForm = (patch: Partial<VariantFormValues>) => {
    setForm((current) => ({ ...current, ...patch }))
  }

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    setError(null)

    if (!form.productId) {
      setError('Please select a product for this variant.')
      return
    }

    if (!form.name.trim()) {
      setError('Variant name/volume is required (e.g. 50ml, 100ml, 200ml).')
      return
    }

    const stockNum = parseInt(form.stock, 10)
    if (isNaN(stockNum) || stockNum < 0) {
      setError('Stock must be a valid number of 0 or greater.')
      return
    }

    const payload: Partial<ProductVariant> = {
      productId: Number(form.productId),
      name: form.name.trim(),
      sku: form.sku.trim() || undefined,
      stock: stockNum,
      price: form.price.trim() ? parseFloat(form.price) : undefined,
      compareAtPrice: form.compareAtPrice.trim() ? parseFloat(form.compareAtPrice) : undefined,
      imageUrl: form.imageUrl.trim() || undefined,
      description: form.description.trim() || undefined,
      isActive: form.isActive,
    }

    setIsSubmitting(true)
    try {
      await onSubmit(payload, Number(form.productId))
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save variant.')
    } finally {
      setIsSubmitting(false)
    }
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
        aria-labelledby="variant-modal-title"
        className="relative flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-950"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-purple-50 text-purple-600 dark:bg-purple-950/40 dark:text-purple-400">
              <Layers size={18} />
            </div>
            <div>
              <h2
                id="variant-modal-title"
                className="text-base font-bold text-slate-900 dark:text-slate-100"
              >
                {isEditing ? `Edit Variant: ${variant?.name}` : 'Add Product Variant'}
              </h2>
              <p className="text-[11px] text-slate-500">
                Configure size volumes, individual stock counts, optional images, and descriptions.
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:border-slate-800 dark:text-slate-400 dark:hover:bg-slate-800"
          >
            <X size={16} />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-5">
          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-medium text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-400">
              {error}
            </div>
          )}

          {/* Primary details grid */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {/* Product selection (hidden or disabled if defaultProductId is locked) */}
            <div className={defaultProductId ? 'sm:col-span-1' : 'sm:col-span-2 lg:col-span-1'}>
              <label className={labelClass}>
                Product <span className="text-red-500">*</span>
              </label>
              <select
                className={inputClass}
                disabled={Boolean(defaultProductId && isEditing)}
                value={form.productId}
                onChange={(e) => updateForm({ productId: e.target.value })}
              >
                <option value="">Select a product...</option>
                {products.map((p) => (
                  <option key={p.id} value={String(p.id)}>
                    {p.name} {p.brand ? `(${p.brand})` : ''}
                  </option>
                ))}
              </select>
            </div>

            {/* Variant Name/Option (50ml, 100ml, 200ml) */}
            <div>
              <label className={labelClass}>
                Variant Measure / Size <span className="text-red-500">*</span>
              </label>
              <input
                className={inputClass}
                placeholder="e.g. 50ml, 100ml, 200ml"
                value={form.name}
                onChange={(e) => updateForm({ name: e.target.value })}
              />
            </div>

            {/* Stock Count */}
            <div>
              <label className={labelClass}>
                Stock Count <span className="text-red-500">*</span>
              </label>
              <input
                type="number"
                min="0"
                className={inputClass}
                placeholder="e.g. 50"
                value={form.stock}
                onChange={(e) => updateForm({ stock: e.target.value })}
              />
            </div>

            {/* SKU (Optional) */}
            <div>
              <label className={labelClass}>SKU (Optional)</label>
              <input
                className={inputClass}
                placeholder="e.g. PERF-50ML"
                value={form.sku}
                onChange={(e) => updateForm({ sku: e.target.value })}
              />
            </div>

            {/* Price Override (Optional) */}
            <div>
              <label className={labelClass}>Price Override (৳ Optional)</label>
              <input
                type="number"
                step="0.01"
                min="0"
                className={inputClass}
                placeholder="Leave blank to use base product price"
                value={form.price}
                onChange={(e) => updateForm({ price: e.target.value })}
              />
            </div>

            {/* Compare At Price Override (Optional) */}
            <div>
              <label className={labelClass}>Original / Compare Price (৳)</label>
              <input
                type="number"
                step="0.01"
                min="0"
                className={inputClass}
                placeholder="Optional strike-through price"
                value={form.compareAtPrice}
                onChange={(e) => updateForm({ compareAtPrice: e.target.value })}
              />
            </div>
          </div>

          {/* Active Status */}
          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              id="variant-active-check"
              className="h-4 w-4 rounded border-slate-300 text-slate-900 focus:ring-slate-400"
              checked={form.isActive}
              onChange={(e) => updateForm({ isActive: e.target.checked })}
            />
            <label
              htmlFor="variant-active-check"
              className="text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer"
            >
              Variant is active and available for purchase on storefront
            </label>
          </div>

          {/* Optional Variant Image */}
          <div className="rounded-xl border border-slate-200/80 bg-slate-50/50 p-4 dark:border-slate-800 dark:bg-slate-900/50">
            <MediaUploadField
              label="Variant Image (Optional)"
              description="Upload an image specific to this size/variant. If omitted, the storefront displays the base product's image."
              folder="products/variants"
              allowVideo={false}
              value={form.imageUrl}
              onChange={(url) => updateForm({ imageUrl: url })}
            />
          </div>

          {/* Optional Variant Description */}
          <div>
            <label className={labelClass}>
              Variant Description (Optional Rich Text)
            </label>
            <p className="mb-2 text-[11px] text-slate-500">
              If provided, this description overrides the main product description when customers select this size on the Product Details page.
            </p>
            <RichTextEditor
              value={form.description}
              onChange={(html) => updateForm({ description: html })}
              placeholder="Write a custom description specific to this variant (or leave blank to use the main product description)..."
            />
          </div>

          {/* Footer Actions */}
          <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting || isLoading}
              className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting || isLoading}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-slate-800 disabled:opacity-50 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-slate-200"
            >
              <Layers size={14} />
              {isSubmitting || isLoading ? 'Saving...' : isEditing ? 'Update Variant' : 'Create Variant'}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  )
}

