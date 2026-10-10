import { useMemo, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Layers, Pencil, Plus, Search, Trash2 } from 'lucide-react'
import { CollectionService } from '../api/services/CollectionService'
import { CollectionModal, type CollectionFormValues } from '../components/admin/CollectionModal'
import { LoadingState, StateView } from '../components/common/StateView'
import { ConfirmDialog } from '../components/ui/ConfirmDialog'
import { useApiQuery } from '../hooks/useApiQuery'
import type { Collection, ID } from '../types/models'

function invalidateCollectionQueries(queryClient: ReturnType<typeof useQueryClient>) {
  void queryClient.invalidateQueries({ queryKey: ['admin', 'collections'] })
  void queryClient.invalidateQueries({ queryKey: ['collections'] })
  void queryClient.invalidateQueries({ queryKey: ['admin', 'products'] })
  void queryClient.invalidateQueries({ queryKey: ['products'] })
  void queryClient.invalidateQueries({ queryKey: ['homepage'] })
}

export function AdminCollectionsPage() {
  const queryClient = useQueryClient()
  const collectionsQuery = useApiQuery({
    queryKey: ['admin', 'collections'],
    queryFn: () => CollectionService.getAll(),
  })

  const [search, setSearch] = useState('')
  const [modalOpen, setModalOpen] = useState(false)
  const [editingCollection, setEditingCollection] = useState<Collection | null>(null)
  const [collectionToDelete, setCollectionToDelete] = useState<Collection | null>(null)

  const createMutation = useMutation({
    mutationFn: (data: CollectionFormValues) =>
      CollectionService.create({ name: data.name, slug: data.slug, description: data.description, isActive: data.isActive }),
    onSuccess: () => invalidateCollectionQueries(queryClient),
  })

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: ID; data: CollectionFormValues }) =>
      CollectionService.update(id, { name: data.name, slug: data.slug, description: data.description, isActive: data.isActive }),
    onSuccess: () => invalidateCollectionQueries(queryClient),
  })

  const deleteMutation = useMutation({
    mutationFn: (id: ID) => CollectionService.delete(id),
    onSuccess: () => invalidateCollectionQueries(queryClient),
  })

  const collections = useMemo(() => collectionsQuery.data ?? [], [collectionsQuery.data])
  const filteredCollections = useMemo(
    () =>
      collections.filter(
        (collection) =>
          collection.name.toLowerCase().includes(search.toLowerCase()) ||
          collection.slug.toLowerCase().includes(search.toLowerCase()) ||
          (collection.description ?? '').toLowerCase().includes(search.toLowerCase()),
      ),
    [collections, search],
  )

  const handleSubmitModal = async (data: CollectionFormValues) => {
    if (editingCollection) {
      await updateMutation.mutateAsync({ id: editingCollection.id, data })
      return
    }
    await createMutation.mutateAsync(data)
  }

  const handleConfirmDelete = async () => {
    if (!collectionToDelete) return
    await deleteMutation.mutateAsync(collectionToDelete.id)
    setCollectionToDelete(null)
  }

  if (collectionsQuery.isLoading) {
    return (
      <div className="mx-auto max-w-container-max space-y-6">
        <LoadingState />
      </div>
    )
  }

  if (collectionsQuery.isError) {
    return (
      <div className="mx-auto max-w-container-max space-y-6">
        <StateView
          title="Could not load collections"
          description="Unable to load collections from the API."
          actionLabel="Retry"
          onAction={() => void collectionsQuery.refetch()}
          icon="error"
        />
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-container-max space-y-6">
      <div className="rounded-[32px] border border-slate-300 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-950">
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-sm uppercase tracking-[0.35em] text-slate-600 dark:text-slate-400">Catalog Management</p>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-950 dark:text-slate-100">Collections</h1>
            <p className="mt-2 max-w-2xl text-sm text-slate-600 dark:text-slate-400">
              Reusable product groupings such as Summer Collection or Clearance. Products keep their category and can
              belong to any number of collections, which homepage slider buttons can then filter by.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setEditingCollection(null)
              setModalOpen(true)
            }}
            className="inline-flex h-12 items-center justify-center gap-2 rounded-2xl bg-slate-950 px-5 text-sm font-semibold text-white transition hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-slate-200"
          >
            <Plus size={18} />
            Add New Collection
          </button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-[28px] border border-slate-300 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-950">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-900 dark:bg-slate-900 dark:text-slate-100">
              <Layers size={20} />
            </div>
            <div>
              <p className="text-xs uppercase tracking-[0.2em] text-slate-600 dark:text-slate-400">Total Collections</p>
              <p className="mt-1 text-2xl font-bold text-slate-950 dark:text-slate-100">{collections.length}</p>
            </div>
          </div>
        </div>
        <div className="rounded-[28px] border border-slate-300 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-950">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-900 dark:bg-slate-900 dark:text-slate-100">
              <Plus size={20} />
            </div>
            <div>
              <p className="text-xs uppercase tracking-[0.2em] text-slate-600 dark:text-slate-400">Active</p>
              <p className="mt-1 text-2xl font-bold text-slate-950 dark:text-slate-100">
                {collections.filter((collection) => collection.isActive).length}
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="rounded-[32px] border border-slate-300 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-950">
        <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative max-w-md flex-1">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500" size={18} />
            <input
              type="text"
              placeholder="Search collections by name, slug, or description..."
              className="w-full rounded-2xl border border-slate-300 bg-slate-50 py-3 pl-11 pr-4 text-sm text-slate-900 outline-none transition focus:border-slate-400 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            Showing <span className="font-semibold text-slate-900 dark:text-slate-100">{filteredCollections.length}</span> of {collections.length} collections
          </p>
        </div>

        {filteredCollections.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-slate-300 py-12 text-center dark:border-slate-800">
            <Layers className="mx-auto text-slate-500" size={36} />
            <h3 className="mt-3 text-lg font-semibold text-slate-900 dark:text-slate-100">No Collections Found</h3>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              {search ? 'No collections matched your search criteria.' : 'Create your first collection to get started.'}
            </p>
            {!search ? (
              <button
                type="button"
                onClick={() => {
                  setEditingCollection(null)
                  setModalOpen(true)
                }}
                className="mt-4 inline-flex items-center gap-2 rounded-2xl bg-slate-950 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-slate-200"
              >
                <Plus size={16} />
                Add New Collection
              </button>
            ) : null}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-slate-700 dark:text-slate-300">
              <thead className="border-b border-slate-300 text-xs font-semibold uppercase tracking-wider text-slate-600 dark:border-slate-800 dark:text-slate-400">
                <tr>
                  <th className="pb-4 pl-2">Collection</th>
                  <th className="pb-4">Slug</th>
                  <th className="pb-4">Description</th>
                  <th className="pb-4">Status</th>
                  <th className="pb-4 pr-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-300 dark:divide-slate-800/60">
                {filteredCollections.map((collection) => (
                  <tr key={collection.id} className="transition hover:bg-slate-50/50 dark:hover:bg-slate-900/40">
                    <td className="py-4 pl-2 font-medium text-slate-950 dark:text-slate-100">{collection.name}</td>
                    <td className="py-4">
                      <span className="inline-block rounded-xl bg-slate-100 px-3 py-1 font-mono text-xs text-slate-600 dark:bg-slate-900 dark:text-slate-400">
                        {collection.slug}
                      </span>
                    </td>
                    <td className="max-w-md truncate py-4 text-slate-600 dark:text-slate-400">
                      {collection.description || '—'}
                    </td>
                    <td className="py-4">
                      <span
                        className={`inline-block rounded-full px-3 py-1 text-xs font-semibold ${
                          collection.isActive
                            ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400'
                            : 'bg-slate-100 text-slate-600 dark:bg-slate-900 dark:text-slate-400'
                        }`}
                      >
                        {collection.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="py-4 pr-2 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingCollection(collection)
                            setModalOpen(true)
                          }}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-200 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800"
                        >
                          <Pencil size={14} />
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => setCollectionToDelete(collection)}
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

      <CollectionModal
        open={modalOpen}
        initialCollection={editingCollection}
        onClose={() => {
          setModalOpen(false)
          setEditingCollection(null)
        }}
        onSubmit={handleSubmitModal}
      />

      <ConfirmDialog
        open={collectionToDelete !== null}
        title="Delete Collection?"
        description={`Are you sure you want to delete "${collectionToDelete?.name}"? Products in this collection will be unassigned, and any slider filter pointing at it will be removed.`}
        confirmLabel="Delete Collection"
        variant="danger"
        onCancel={() => setCollectionToDelete(null)}
        onConfirm={() => void handleConfirmDelete()}
      />
    </div>
  )
}
