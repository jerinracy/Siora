import { useEffect, useState, type FormEvent } from 'react'
import { Pencil, Plus, X } from 'lucide-react'
import type { Brand } from '../../types/models'
import { MediaUploadField } from './MediaUploadField'

export interface BrandFormValues {
  name: string
  slug?: string
  description?: string
  logoUrl: string | null
}

interface BrandModalProps {
  open: boolean
  onClose: () => void
  onSubmit: (brand: BrandFormValues) => Promise<void>
  initialBrand?: Brand | null
}

const inputClass =
  'w-full rounded-2xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-slate-400 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100'

const labelClass = 'mb-2 block text-xs font-semibold uppercase tracking-[0.2em] text-slate-600 dark:text-slate-400'

export function BrandModal({ open, onClose, onSubmit, initialBrand }: BrandModalProps) {
  const isEditing = Boolean(initialBrand)
  const [name, setName] = useState('')
  const [slug, setSlug] = useState('')
  const [description, setDescription] = useState('')
  const [logoUrl, setLogoUrl] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return

    let cancelled = false
    queueMicrotask(() => {
      if (cancelled) return
      setName(initialBrand?.name ?? '')
      setSlug(initialBrand?.slug ?? '')
      setDescription(initialBrand?.description ?? '')
      setLogoUrl(initialBrand?.logoUrl ?? '')
      setError(null)
    })

    return () => {
      cancelled = true
    }
  }, [open, initialBrand])

  if (!open) return null

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!name.trim()) {
      setError('Brand Name is required.')
      return
    }

    setIsSubmitting(true)
    setError(null)

    try {
      await onSubmit({
        name: name.trim(),
        slug: slug.trim() || undefined,
        description: description.trim() || undefined,
        logoUrl: logoUrl || null,
      })
      onClose()
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'Failed to save brand.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm" onClick={onClose} />

      <div className="relative max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-[32px] border border-slate-300 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-950 sm:p-8">
        <div className="flex items-center justify-between border-b border-slate-300 pb-4 dark:border-slate-800">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-slate-100 text-slate-900 dark:bg-slate-800 dark:text-slate-100">
              {isEditing ? <Pencil size={18} /> : <Plus size={18} />}
            </div>
            <div>
              <h2 className="text-xl font-semibold tracking-tight text-slate-950 dark:text-slate-100">
                {isEditing ? 'Edit Brand' : 'Add New Brand'}
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                {isEditing ? 'Update brand details and logo.' : 'Create a new brand for your catalog.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="rounded-full p-2 text-slate-500 transition hover:bg-slate-200 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X size={18} />
          </button>
        </div>

        {error ? (
          <div className="mt-4 rounded-2xl bg-red-50 p-4 text-sm text-red-600 dark:bg-red-950/50 dark:text-red-400">
            {error}
          </div>
        ) : null}

        <form onSubmit={(event) => void handleSubmit(event)} className="mt-6 space-y-5">
          <div>
            <label htmlFor="brand-name" className={labelClass}>
              Brand Name *
            </label>
            <input
              id="brand-name"
              type="text"
              required
              className={inputClass}
              placeholder="e.g. Siora"
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
          </div>

          <div>
            <label htmlFor="brand-slug" className={labelClass}>
              Slug <span className="normal-case font-normal text-slate-500">(Optional)</span>
            </label>
            <input
              id="brand-slug"
              type="text"
              className={inputClass}
              placeholder="e.g. siora"
              value={slug}
              onChange={(event) => setSlug(event.target.value)}
            />
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
              Leave blank to automatically generate a slug from the brand name.
            </p>
          </div>

          <div>
            <label htmlFor="brand-description" className={labelClass}>
              Description <span className="normal-case font-normal text-slate-500">(Optional)</span>
            </label>
            <textarea
              id="brand-description"
              rows={3}
              className={inputClass}
              placeholder="Brief description of this brand..."
              value={description}
              onChange={(event) => setDescription(event.target.value)}
            />
          </div>

          <MediaUploadField
            label="Brand Logo"
            value={logoUrl}
            onChange={setLogoUrl}
            description="Upload a square image to represent this brand."
            folder="brands"
            allowVideo={false}
          />

          <div className="flex items-center justify-end gap-3 border-t border-slate-300 pt-4 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="rounded-2xl border border-slate-300 px-5 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-900"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center gap-2 rounded-2xl bg-slate-950 px-6 py-3 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:opacity-50 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-slate-200"
            >
              {isSubmitting ? 'Saving...' : isEditing ? 'Update Brand' : 'Create Brand'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
