import { useEffect, useState, type FormEvent } from 'react'
import { FolderPlus, Pencil, X } from 'lucide-react'
import type { Category } from '../../types/models'

interface CategoryModalProps {
  open: boolean
  onClose: () => void
  onSubmit: (category: { name: string; slug?: string; description?: string }) => Promise<void>
  initialCategory?: Category | null
}

const inputClass =
  'w-full rounded-2xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-slate-400 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100'

const labelClass = 'mb-2 block text-xs font-semibold uppercase tracking-[0.2em] text-slate-600 dark:text-slate-400'

export function CategoryModal({ open, onClose, onSubmit, initialCategory }: CategoryModalProps) {
  const isEditing = Boolean(initialCategory)
  const [name, setName] = useState('')
  const [slug, setSlug] = useState('')
  const [description, setDescription] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (open) {
      if (initialCategory) {
        setName(initialCategory.name)
        setSlug(initialCategory.slug ?? '')
        setDescription(initialCategory.description ?? '')
      } else {
        setName('')
        setSlug('')
        setDescription('')
      }
      setError(null)
    }
  }, [open, initialCategory])

  if (!open) return null

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    if (!name.trim()) {
      setError('Category Name is required.')
      return
    }

    setIsSubmitting(true)
    setError(null)

    try {
      await onSubmit({
        name: name.trim(),
        slug: slug.trim() || undefined,
        description: description.trim() || undefined,
      })
      onClose()
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'Failed to save category.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm transition-opacity" onClick={onClose} />

      <div className="relative w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-[32px] border border-slate-300 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-950 sm:p-8">
        <div className="flex items-center justify-between border-b border-slate-300 pb-4 dark:border-slate-800">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-slate-100 text-slate-900 dark:bg-slate-800 dark:text-slate-100">
              {isEditing ? <Pencil size={18} /> : <FolderPlus size={18} />}
            </div>
            <div>
              <h2 className="text-xl font-semibold tracking-tight text-slate-950 dark:text-slate-100">
                {isEditing ? 'Edit Category' : 'Add New Category'}
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                {isEditing ? 'Update category details and slug.' : 'Create a new product category.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-2 text-slate-500 hover:bg-slate-200 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X size={18} />
          </button>
        </div>

        {error ? (
          <div className="mt-4 rounded-2xl bg-red-50 p-4 text-sm text-red-600 dark:bg-red-950/50 dark:text-red-400">
            {error}
          </div>
        ) : null}

        <form onSubmit={(e) => void handleSubmit(e)} className="mt-6 space-y-5">
          <div>
            <label htmlFor="category-name" className={labelClass}>
              Category Name *
            </label>
            <input
              id="category-name"
              type="text"
              required
              className={inputClass}
              placeholder="e.g. Eau de Parfum"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>

          <div>
            <label htmlFor="category-slug" className={labelClass}>
              Custom Slug <span className="normal-case font-normal text-slate-500">(Optional)</span>
            </label>
            <input
              id="category-slug"
              type="text"
              className={inputClass}
              placeholder="e.g. eau-de-parfum"
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
            />
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
              Leave blank to automatically generate slug from the category name.
            </p>
          </div>

          <div>
            <label htmlFor="category-description" className={labelClass}>
              Description <span className="normal-case font-normal text-slate-500">(Optional)</span>
            </label>
            <textarea
              id="category-description"
              rows={3}
              className={inputClass}
              placeholder="Brief description of this fragrance category..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-300 dark:border-slate-800">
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
              {isSubmitting ? 'Saving...' : isEditing ? 'Update Category' : 'Create Category'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

