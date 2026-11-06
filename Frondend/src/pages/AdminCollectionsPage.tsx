import { useMemo, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { CheckCircle2, Layers, Pencil, Plus, Search, Trash2, X } from 'lucide-react'
import { CollectionService } from '../api/services/CollectionService'
import { CollectionModal, type CollectionFormValues } from '../components/admin/CollectionModal'
import { LoadingState, StateView } from '../components/common/StateView'
import { ConfirmDialog } from '../components/ui/ConfirmDialog'
import { Badge } from '../components/ui/Badge'
import { useApiQuery } from '../hooks/useApiQuery'
import { AdminPageHeader } from '../components/admin/AdminPageHeader'
import { AdminStatCard } from '../components/admin/AdminStatCard'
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
    return <LoadingState />
  }

  if (collectionsQuery.isError) {
    return (
      <StateView
        title="Could not load collections"
        description="Unable to load collections from the API."
        actionLabel="Retry"
        onAction={() => void collectionsQuery.refetch()}
        icon="error"
      />
    )
  }

  return (
    <div className="mx-auto flex max-w-container-max flex-col gap-4 pb-8">
      {/* ── Page Header (Clean, no hint text) ─────────────────────────────── */}
      <AdminPageHeader eyebrow="Catalog Management" title="Collections">
        <button
          type="button"
          onClick={() => {
            setEditingCollection(null)
            setModalOpen(true)
          }}
          className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-slate-200"
        >
          <Plus size={15} />
          <span>Add Collection</span>
        </button>
      </AdminPageHeader>

      {/* ── Prominent KPI Cards ───────────────────────────────────────────── */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <AdminStatCard
          label="Total Collections"
          value={collections.length}
          variant="purple"
          icon={<Layers />}
        />
        <AdminStatCard
          label="Active Collections"
          value={collections.filter((c) => c.isActive).length}
          variant="green"
          icon={<CheckCircle2 />}
        />
        <AdminStatCard
          label="Filtered Count"
          value={filteredCollections.length}
          variant="peach"
          icon={<Search />}
        />
      </div>

      {/* ── Search Bar ────────────────────────────────────────────────────── */}
      <div className="flex flex-col gap-2 rounded-xl border border-slate-200/80 bg-white p-3 shadow-xs dark:border-slate-800 dark:bg-slate-900 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 sm:max-w-md">
          <Search
            size={15}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
          />
          <input
            type="text"
            placeholder="Search collections by name, slug, or description..."
            className="w-full rounded-lg border border-slate-200 bg-slate-50/80 py-1.5 pl-8 pr-8 text-xs text-slate-900 outline-none transition focus:border-champagne-gold focus:bg-white dark:border-slate-800 dark:bg-slate-800/80 dark:text-slate-100 dark:focus:border-champagne-gold dark:focus:bg-slate-800"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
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
          Showing <span className="font-semibold text-slate-900 dark:text-slate-100">{filteredCollections.length}</span> of {collections.length}
        </p>
      </div>

      {/* ── Collections Data Table ────────────────────────────────────────── */}
      <div className="overflow-hidden rounded-xl border border-slate-200/80 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/60 text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-500">
                <th className="px-4 py-3 font-semibold">Collection</th>
                <th className="px-4 py-3 font-semibold">Slug</th>
                <th className="px-4 py-3 font-semibold">Description</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
              {filteredCollections.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center">
                    <div className="mx-auto flex max-w-sm flex-col items-center justify-center">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-400 dark:bg-slate-800 dark:text-slate-500">
                        <Layers size={20} />
                      </div>
                      <p className="mt-2 text-xs font-semibold text-slate-800 dark:text-slate-200">
                        No collections found
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        {search ? 'No collections matched your search criteria.' : 'Create your first collection to get started.'}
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
                filteredCollections.map((collection) => (
                  <tr
                    key={collection.id}
                    className="group transition-colors hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                  >
                    <td className="px-4 py-2.5 font-semibold text-slate-900 transition-colors group-hover:text-champagne-gold dark:text-slate-100">
                      {collection.name}
                    </td>
                    <td className="px-4 py-2.5">
                      <span className="inline-block rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[11px] text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                        {collection.slug}
                      </span>
                    </td>
                    <td className="max-w-md truncate px-4 py-2.5 text-slate-500 dark:text-slate-400">
                      {collection.description || '—'}
                    </td>
                    <td className="px-4 py-2.5">
                      <Badge
                        variant={collection.isActive ? 'success' : 'default'}
                        className="px-2 py-0.5 text-[9px] tracking-wider"
                      >
                        {collection.isActive ? 'Active' : 'Inactive'}
                      </Badge>
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingCollection(collection)
                            setModalOpen(true)
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200/90 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 shadow-2xs transition hover:border-champagne-gold hover:text-champagne-gold dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-champagne-gold dark:hover:text-amber-400"
                        >
                          <Pencil size={11} />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setCollectionToDelete(collection)}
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
