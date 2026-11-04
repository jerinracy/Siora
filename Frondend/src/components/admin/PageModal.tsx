import { useEffect, useState, type FormEvent } from 'react'
import { FilePlus, FileText, X } from 'lucide-react'
import { PageService } from '../../api/services/PageService'
import type { CmsPage, CmsPageListItem } from '../../types/models'
import { RichTextEditor } from './RichTextEditor'

interface PageModalProps {
  open: boolean
  onClose: () => void
  onSubmit: (page: Partial<CmsPage>) => Promise<void>
  initialPage?: CmsPageListItem | null
}

const inputClass =
  'w-full rounded-2xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-slate-400 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100'

const labelClass =
  'mb-2 block text-xs font-semibold uppercase tracking-[0.2em] text-slate-600 dark:text-slate-400'

export function PageModal({ open, onClose, onSubmit, initialPage }: PageModalProps) {
  const isEditing = Boolean(initialPage)
  const [title, setTitle] = useState('')
  const [slug, setSlug] = useState('')
  const [content, setContent] = useState('')
  const [metaDescription, setMetaDescription] = useState('')
  const [isPublished, setIsPublished] = useState(true)

  const [isLoadingDetails, setIsLoadingDetails] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (open) {
      if (initialPage) {
        setTitle(initialPage.title)
        setSlug(initialPage.slug)
        setMetaDescription(initialPage.metaDescription ?? '')
        setIsPublished(initialPage.isPublished)
        setIsLoadingDetails(true)

        // Fetch full content for editing
        PageService.getAdminPageById(initialPage.id)
          .then((fullPage) => {
            setContent(fullPage.content ?? '')
          })
          .catch((err) => {
            setError(err instanceof Error ? err.message : 'Failed to load page content.')
          })
          .finally(() => {
            setIsLoadingDetails(false)
          })
      } else {
        setTitle('')
        setSlug('')
        setContent('')
        setMetaDescription('')
        setIsPublished(true)
        setIsLoadingDetails(false)
      }
      setError(null)
    }
  }, [open, initialPage])

  if (!open) return null

  const handleTitleChange = (newTitle: string) => {
    setTitle(newTitle)
    if (!isEditing && !slug) {
      // Auto-suggest slug
      const generated = newTitle
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '')
      setSlug(generated)
    }
  }

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    if (!title.trim()) {
      setError('Page title is required.')
      return
    }

    setIsSubmitting(true)
    setError(null)

    try {
      await onSubmit({
        title: title.trim(),
        slug: slug.trim() || undefined,
        content: content.trim(),
        metaDescription: metaDescription.trim() || undefined,
        isPublished,
      })
      onClose()
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'Failed to save page.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
      role="dialog"
    >
      <div
        className="relative flex max-h-[92vh] w-full max-w-4xl flex-col rounded-3xl border border-slate-300 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-950 sm:p-8"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 pb-5 dark:border-slate-800">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-100">
              {isEditing ? <FileText size={20} /> : <FilePlus size={20} />}
            </div>
            <div>
              <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                {isEditing ? `Edit Page: ${initialPage?.title}` : 'Create New Page'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Manage live copy, formatting, and SEO settings for this page.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-full p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X size={20} />
          </button>
        </div>

        {/* Scrollable Form Body */}
        <div className="custom-scrollbar flex-1 overflow-y-auto py-6">
          {error ? (
            <div className="mb-6 rounded-2xl border border-red-300 bg-red-50 p-4 text-xs font-medium text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-400">
              {error}
            </div>
          ) : null}

          {isLoadingDetails ? (
            <div className="py-12 text-center text-sm text-slate-500">
              Loading page content...
            </div>
          ) : (
            <form id="page-form" onSubmit={handleSubmit} className="space-y-6">
              <div className="grid gap-6 sm:grid-cols-2">
                <div>
                  <label className={labelClass} htmlFor="page-title">
                    Page Title *
                  </label>
                  <input
                    id="page-title"
                    type="text"
                    required
                    placeholder="e.g. Privacy Policy"
                    value={title}
                    onChange={(e) => handleTitleChange(e.target.value)}
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className={labelClass} htmlFor="page-slug">
                    URL Slug *
                  </label>
                  <input
                    id="page-slug"
                    type="text"
                    required
                    placeholder="e.g. privacy-policy"
                    value={slug}
                    onChange={(e) => setSlug(e.target.value)}
                    className={inputClass}
                  />
                  <p className="mt-1 text-[11px] text-slate-400">
                    Will appear at: <code className="text-slate-600 dark:text-slate-300">/{slug || 'page-slug'}</code>
                  </p>
                </div>
              </div>

              <div>
                <label className={labelClass} htmlFor="page-meta">
                  Meta Description (For SEO & Search Previews)
                </label>
                <input
                  id="page-meta"
                  type="text"
                  placeholder="Concise summary for search engines and social cards..."
                  value={metaDescription}
                  onChange={(e) => setMetaDescription(e.target.value)}
                  className={inputClass}
                />
              </div>

              <div>
                <div className="mb-2 flex items-center justify-between">
                  <label className={labelClass}>Page Content (Rich Text Editor)</label>
                  <span className="text-xs text-slate-400">
                    Supports bold, italic, headings, links & lists
                  </span>
                </div>
                <RichTextEditor
                  value={content}
                  onChange={setContent}
                  placeholder="Compose page copy with headings, formatted text, and links..."
                />
              </div>

              <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-900/60">
                <input
                  id="page-is-published"
                  type="checkbox"
                  checked={isPublished}
                  onChange={(e) => setIsPublished(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-slate-900 focus:ring-slate-400 dark:border-slate-700 dark:bg-slate-800"
                />
                <label htmlFor="page-is-published" className="cursor-pointer text-sm font-medium text-slate-800 dark:text-slate-200">
                  Publish to storefront (Visible to all visitors)
                </label>
              </div>
            </form>
          )}
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-5 dark:border-slate-800">
          <button
            type="button"
            onClick={onClose}
            className="rounded-full border border-slate-300 px-5 py-2.5 text-xs font-semibold uppercase tracking-wider text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="page-form"
            disabled={isSubmitting || isLoadingDetails}
            className="rounded-full bg-slate-900 px-6 py-2.5 text-xs font-semibold uppercase tracking-wider text-white shadow-md transition hover:bg-slate-800 disabled:opacity-60 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-200"
          >
            {isSubmitting ? 'Saving...' : isEditing ? 'Update Page' : 'Create Page'}
          </button>
        </div>
      </div>
    </div>
  )
}

