import { useMemo, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { FolderPlus, FolderTree, Pencil, Search, Trash2 } from 'lucide-react'
import { CategoryService } from '../api/services/CategoryService'
import { CategoryModal } from '../components/admin/CategoryModal'
import { LoadingState, StateView } from '../components/common/StateView'
import { ConfirmDialog } from '../components/ui/ConfirmDialog'
import { useApiQuery } from '../hooks/useApiQuery'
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
    mutationFn: (data: { name: string; slug?: string; description?: string }) => CategoryService.create(data),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'categories'] })
    },
  })

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: ID; data: { name: string; slug?: string; description?: string } }) =>
      CategoryService.update(id, data),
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

  const handleSubmitModal = async (data: { name: string; slug?: string; description?: string }) => {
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
    return (
      <div className="mx-auto max-w-container-max space-y-6">
        <LoadingState />
      </div>
    )
  }

  if (categoriesQuery.isError) {
    return (
      <div className="mx-auto max-w-container-max space-y-6">
        <StateView
          title="Could not load categories"
          description="Unable to load categories from the API."
          actionLabel="Retry"
          onAction={() => void categoriesQuery.refetch()}
          icon="error"
        />
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-container-max space-y-6">
      {/* Header Banner */}
      <div className="rounded-[32px] border border-slate-300 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-950">
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-sm uppercase tracking-[0.35em] text-slate-600 dark:text-slate-400">Inventory Management</p>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-950 dark:text-slate-100">
              Product Categories
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-slate-600 dark:text-slate-400">
              Organize products into categories for browsing, storefront navigation, and catalog filters.
            </p>
          </div>
          <button
            type="button"
            onClick={handleOpenAddModal}
            className="inline-flex h-12 items-center justify-center gap-2 rounded-2xl bg-slate-950 px-5 text-sm font-semibold text-white transition hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-slate-200"
          >
            <FolderPlus size={18} />
            Add Category
          </button>
        </div>
      </div>

      {/* Metrics Card */}
      <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3">
        <div className="rounded-[28px] border border-slate-300 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-950">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-900 dark:bg-slate-900 dark:text-slate-100">
              <FolderTree size={20} />
            </div>
            <div>
              <p className="text-xs uppercase tracking-[0.2em] text-slate-600 dark:text-slate-400">Total Categories</p>
              <p className="mt-1 text-2xl font-bold text-slate-950 dark:text-slate-100">{categories.length}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="rounded-[32px] border border-slate-300 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-950">
        <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative max-w-md flex-1">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500" size={18} />
            <input
              type="text"
              placeholder="Search categories by name, slug, or description..."
              className="w-full rounded-2xl border border-slate-300 bg-slate-50 py-3 pl-11 pr-4 text-sm text-slate-900 outline-none transition focus:border-slate-400 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            Showing <span className="font-semibold text-slate-900 dark:text-slate-100">{filteredCategories.length}</span> of {categories.length} categories
          </p>
        </div>

        {filteredCategories.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-slate-300 py-12 text-center dark:border-slate-800">
            <FolderTree className="mx-auto text-slate-500" size={36} />
            <h3 className="mt-3 text-lg font-semibold text-slate-900 dark:text-slate-100">No Categories Found</h3>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              {search ? 'No categories matched your search criteria.' : 'Create your first category to get started.'}
            </p>
            {!search ? (
              <button
                type="button"
                onClick={handleOpenAddModal}
                className="mt-4 inline-flex items-center gap-2 rounded-2xl bg-slate-950 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-slate-200"
              >
                <FolderPlus size={16} />
                Add Category
              </button>
            ) : null}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-slate-700 dark:text-slate-300">
              <thead className="border-b border-slate-300 text-xs font-semibold uppercase tracking-wider text-slate-600 dark:border-slate-800 dark:text-slate-400">
                <tr>
                  <th className="pb-4 pl-2">Name</th>
                  <th className="pb-4">Slug</th>
                  <th className="pb-4">Description</th>
                  <th className="pb-4 pr-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-300 dark:divide-slate-800/60">
                {filteredCategories.map((category) => (
                  <tr key={category.id} className="transition hover:bg-slate-50/50 dark:hover:bg-slate-900/40">
                    <td className="py-4 pl-2 font-medium text-slate-950 dark:text-slate-100">
                      {category.name}
                    </td>
                    <td className="py-4">
                      <span className="inline-block rounded-xl bg-slate-100 px-3 py-1 font-mono text-xs text-slate-600 dark:bg-slate-900 dark:text-slate-400">
                        {category.slug}
                      </span>
                    </td>
                    <td className="py-4 text-slate-600 dark:text-slate-400 max-w-md truncate">
                      {category.description || '—'}
                    </td>
                    <td className="py-4 pr-2 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => handleOpenEditModal(category)}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-200 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800"
                        >
                          <Pencil size={14} />
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => setCategoryToDelete(category)}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 px-3 py-1.5 text-xs font-medium text-red-600 transition hover:bg-red-50 dark:border-red-950 dark:text-red-400 dark:hover:bg-red-950/40"
                        >
                          <Trash2 size={14} />
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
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

