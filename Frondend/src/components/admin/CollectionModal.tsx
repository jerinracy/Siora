import { useEffect, useState, type FormEvent } from 'react'
import { Pencil, Plus, X } from 'lucide-react'
import type { Collection } from '../../types/models'

export interface CollectionFormValues {
  name: string
  slug: string
  description: string
  isActive: boolean
}

interface CollectionModalProps {
  open: boolean
  onClose: () => void
  onSubmit: (values: CollectionFormValues) => Promise<void>
  initialCollection?: Collection | null
}

const inputClass =
  'w-full rounded-2xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-slate-400 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100'

const labelClass = 'mb-2 block text-xs font-semibold uppercase tracking-[0.2em] text-slate-600 dark:text-slate-400'

export function CollectionModal({ open, onClose, onSubmit, initialCollection }: CollectionModalProps) {
  const isEditing = Boolean(initialCollection)
  const [name, setName] = useState('')
  const [slug, setSlug] = useState('')
  const [description, setDescription] = useState('')
  const [isActive, setIsActive] = useState(true)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return

    queueMicrotask(() => {
      setName(initialCollection?.name ?? '')
      setSlug(initialCollection?.slug ?? '')
      setDescription(initialCollection?.description ?? '')
      setIsActive(initialCollection?.isActive ?? true)
      setError(null)
    })
  }, [open, initialCollection])

  useEffect(() => {
    if (!open) return

    function handleEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose()
    }

    document.addEventListener('keydown', handleEscape)
    return () => document.removeEventListener('keydown', handleEscape)
  }, [open, onClose])

  if (!open) return null

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    if (!name.trim()) {
      setError('Collection name is required.')
      return
    }

    setIsSubmitting(true)
    setError(null)

    try {
      await onSubmit({ name: name.trim(), slug: slug.trim(), description: description.trim(), isActive })
      onClose()
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'Failed to save collection.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
      <div className="w-full max-w-2xl rounded-[28px] bg-white p-6 shadow-2xl dark:bg-slate-950">
        <div className="mb-6 flex items-start justify-between">
          <div>
            <h2 className="text-xl font-semibold tracking-tight text-slate-950 dark:text-slate-100">
              {isEditing ? 'Edit Collection' : 'New Collection'}
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Collections group products for promotions and slider buttons. They sit alongside categories.
            </p>
          </div>
          <button
            aria-label="Close"
            className="rounded-full p-2 text-slate-500 transition hover:bg-slate-200 hover:text-slate-700 dark:hover:bg-slate-900"
            onClick={onClose}
            type="button"
          >
            <X size={18} />
          </button>
        </div>

        <form className="space-y-4" onSubmit={(event) => void handleSubmit(event)}>
          <div>
            <label className={labelClass} htmlFor="collection-name">Name</label>
            <input
              className={inputClass}
              id="collection-name"
              onChange={(event) => setName(event.target.value)}
              placeholder="Summer Collection"
              value={name}
            />
          </div>
          <div>
            <label className={labelClass} htmlFor="collection-slug">Slug</label>
            <input
              className={inputClass}
              id="collection-slug"
              onChange={(event) => setSlug(event.target.value)}
              placeholder="summer-collection"
              value={slug}
            />
          </div>
          <div>
            <label className={labelClass} htmlFor="collection-description">Description</label>
            <textarea
              className={`${inputClass} min-h-24`}
              id="collection-description"
              onChange={(event) => setDescription(event.target.value)}
              placeholder="Warm weather fragrances"
              value={description}
            />
          </div>
          <label className="flex items-center gap-3 text-sm text-slate-700 dark:text-slate-200">
            <input
              checked={isActive}
              className="h-4 w-4"
              onChange={(event) => setIsActive(event.target.checked)}
              type="checkbox"
            />
            Active (visible for filtering and assignments)
          </label>

          {error ? (
            <p className="rounded-2xl bg-red-50 p-3 text-sm text-red-600 dark:bg-red-950/50 dark:text-red-400">
              {error}
            </p>
          ) : null}

          <div className="flex gap-3 pt-2">
            <button
              className="inline-flex items-center gap-2 rounded-3xl bg-slate-950 px-5 py-3 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:opacity-50 dark:bg-slate-100 dark:text-slate-950"
              disabled={isSubmitting}
              type="submit"
            >
              {isEditing ? <Pencil size={16} /> : <Plus size={16} />}
              {isSubmitting ? 'Saving...' : isEditing ? 'Update Collection' : 'Create Collection'}
            </button>
            <button
              className="rounded-3xl border border-slate-300 px-5 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
              onClick={onClose}
              type="button"
            >
              Cancel
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
