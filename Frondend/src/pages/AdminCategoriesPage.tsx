import { useMemo, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { FolderCheck, FolderPlus, FolderTree, Pencil, Search, Trash2, X } from 'lucide-react'
import { CategoryService } from '../api/services/CategoryService'
import { CategoryModal } from '../components/admin/CategoryModal'
import { LoadingState, StateView } from '../components/common/StateView'
import { ConfirmDialog } from '../components/ui/ConfirmDialog'
import { useApiQuery } from '../hooks/useApiQuery'
import { AdminPageHeader } from '../components/admin/AdminPageHeader'
import { AdminStatCard } from '../components/admin/AdminStatCard'
import type { Category, ID } from '../types/models'

export function AdminCategoriesPage() {
  const queryClient = useQueryClient()
  const categoriesQuery = useApiQuery({
    queryKey: ['admin', 'categories'],
    queryFn: () => CategoryService.getAll(),
  })

  const [search, setSearch] = useState('')
  const [modalOpen, setModalOpen] = useState(false)
  const [editingCategory, setEditingCategory] = useState<Category | null>(null)
  const [categoryToDelete, setCategoryToDelete] = useState<Category | null>(null)

  const createMutation = useMutation({
    mutationFn: (data: { name: string; slug?: string; description?: string }) =>
      CategoryService.create(data),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'categories'] })
    },
  })

  const updateMutation = useMutation({
    mutationFn: ({
      id,
      data,
    }: {
      id: ID
      data: { name: string; slug?: string; description?: string }
    }) => CategoryService.update(id, data),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'categories'] })
    },
  })

  const deleteMutation = useMutation({
    mutationFn: (id: ID) => CategoryService.delete(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'categories'] })
    },
  })

  const categories = categoriesQuery.data ?? []

  const filteredCategories = useMemo(
    () =>
      categories.filter(
        (cat) =>
          cat.name.toLowerCase().includes(search.toLowerCase()) ||
          cat.slug.toLowerCase().includes(search.toLowerCase()) ||
          (cat.description ?? '').toLowerCase().includes(search.toLowerCase())
      ),
    [categories, search]
  )

  const handleOpenAddModal = () => {
    setEditingCategory(null)
    setModalOpen(true)
  }

  const handleOpenEditModal = (category: Category) => {
    setEditingCategory(category)
    setModalOpen(true)
  }

  const handleSubmitModal = async (data: {
    name: string
    slug?: string
    description?: string
  }) => {
    if (editingCategory) {
      await updateMutation.mutateAsync({ id: editingCategory.id, data })
    } else {
      await createMutation.mutateAsync(data)
    }
  }

  const handleConfirmDelete = async () => {
    if (!categoryToDelete) return
    await deleteMutation.mutateAsync(categoryToDelete.id)
    setCategoryToDelete(null)
  }

  if (categoriesQuery.isLoading) {
    return <LoadingState />
  }

  if (categoriesQuery.isError) {
    return (
      <StateView
        title="Could not load categories"
        description="Unable to load categories from the API."
        actionLabel="Retry"
        onAction={() => void categoriesQuery.refetch()}
        icon="error"
      />
    )
  }

  return (
    <div className="mx-auto flex max-w-container-max flex-col gap-4 pb-8">
      {/* ── Page Header (Clean, no hint text) ─────────────────────────────── */}
      <AdminPageHeader eyebrow="Catalog Management" title="Categories">
        <button
          type="button"
          onClick={handleOpenAddModal}
          className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-slate-200"
        >
          <FolderPlus size={15} />
          <span>Add Category</span>
        </button>
      </AdminPageHeader>

      {/* ── Prominent KPI Cards ───────────────────────────────────────────── */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <AdminStatCard
          label="Total Categories"
          value={categories.length}
          variant="purple"
          icon={<FolderTree />}
        />
        <AdminStatCard
          label="Active Slugs"
          value={categories.filter((c) => !!c.slug).length}
          variant="blue"
          icon={<FolderCheck />}
        />
        <AdminStatCard
          label="Filtered Count"
          value={filteredCategories.length}
          variant="peach"
          icon={<Search />}
        />
      </div>

      {/* ── Search & Filter Controls ──────────────────────────────────────── */}
      <div className="flex flex-col gap-2 rounded-xl border border-slate-200/80 bg-white p-3 shadow-xs dark:border-slate-800 dark:bg-slate-900 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 sm:max-w-md">
          <Search
            size={15}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
          />
          <input
            type="text"
            placeholder="Search categories by name, slug, or description..."
            className="w-full rounded-lg border border-slate-200 bg-slate-50/80 py-1.5 pl-8 pr-8 text-xs text-slate-900 outline-none transition focus:border-champagne-gold focus:bg-white dark:border-slate-800 dark:bg-slate-800/80 dark:text-slate-100 dark:focus:border-champagne-gold dark:focus:bg-slate-800"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          {search ? (
            <button
              type="button"
              onClick={() => setSearch('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
            >
              <X size={13} />
            </button>
          ) : null}
        </div>
        <p className="text-[11px] text-slate-500 dark:text-slate-400">
          Showing <span className="font-semibold text-slate-900 dark:text-slate-100">{filteredCategories.length}</span> of {categories.length}
        </p>
      </div>

      {/* ── Categories Data Table ─────────────────────────────────────────── */}
      <div className="overflow-hidden rounded-xl border border-slate-200/80 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/60 text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-500">
                <th className="px-4 py-3 font-semibold">Name</th>
                <th className="px-4 py-3 font-semibold">Slug</th>
                <th className="px-4 py-3 font-semibold">Description</th>
                <th className="px-4 py-3 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
              {filteredCategories.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-10 text-center">
                    <div className="mx-auto flex max-w-sm flex-col items-center justify-center">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-400 dark:bg-slate-800 dark:text-slate-500">
                        <FolderTree size={20} />
                      </div>
                      <p className="mt-2 text-xs font-semibold text-slate-800 dark:text-slate-200">
                        No categories found
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        {search ? 'No categories matched your search criteria.' : 'Create your first category to get started.'}
                      </p>
                      {search ? (
                        <button
                          type="button"
                          onClick={() => setSearch('')}
                          className="mt-3 rounded-lg border border-slate-300 px-3 py-1 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                        >
                          Clear Search
                        </button>
                      ) : null}
                    </div>
                  </td>
                </tr>
              ) : (
                filteredCategories.map((category) => (
                  <tr
                    key={category.id}
                    className="group transition-colors hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                  >
                    <td className="px-4 py-2.5 font-semibold text-slate-900 transition-colors group-hover:text-champagne-gold dark:text-slate-100">
                      {category.name}
                    </td>
                    <td className="px-4 py-2.5">
                      <span className="inline-block rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[11px] text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                        {category.slug}
                      </span>
                    </td>
                    <td className="max-w-md truncate px-4 py-2.5 text-slate-500 dark:text-slate-400">
                      {category.description || '—'}
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleOpenEditModal(category)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200/90 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 shadow-2xs transition hover:border-champagne-gold hover:text-champagne-gold dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-champagne-gold dark:hover:text-amber-400"
                        >
                          <Pencil size={11} />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setCategoryToDelete(category)}
                          className="inline-flex items-center gap-1 rounded-lg border border-red-200/80 bg-white px-2.5 py-1 text-xs font-semibold text-red-600 shadow-2xs transition hover:bg-red-50 dark:border-red-900/50 dark:bg-slate-900 dark:text-red-400 dark:hover:bg-red-950/30"
                        >
                          <Trash2 size={11} />
                          <span>Delete</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Category Modal */}
      <CategoryModal
        open={modalOpen}
        initialCategory={editingCategory}
        onClose={() => {
          setModalOpen(false)
          setEditingCategory(null)
        }}
        onSubmit={handleSubmitModal}
      />

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        open={categoryToDelete !== null}
        title="Delete Category?"
        description={`Are you sure you want to delete "${categoryToDelete?.name}"? Products in this category may be unassigned.`}
        confirmLabel="Delete Category"
        variant="danger"
        onCancel={() => setCategoryToDelete(null)}
        onConfirm={() => void handleConfirmDelete()}
      />
    </div>
  )
}
