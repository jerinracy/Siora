import { useMemo, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Pencil, Plus, Search, Tag, Trash2 } from 'lucide-react'
import { BrandService } from '../api/services/BrandService'
import { resolveMediaUrl } from '../api/utils/mediaUrl'
import { BrandModal, type BrandFormValues } from '../components/admin/BrandModal'
import { LoadingState, StateView } from '../components/common/StateView'
import { ConfirmDialog } from '../components/ui/ConfirmDialog'
import { SmartImage } from '../components/ui/SmartImage'
import { useApiQuery } from '../hooks/useApiQuery'
import type { Brand, ID } from '../types/models'

function invalidateBrandQueries(queryClient: ReturnType<typeof useQueryClient>) {
  void queryClient.invalidateQueries({ queryKey: ['admin', 'brands'] })
  void queryClient.invalidateQueries({ queryKey: ['brands'] })
  void queryClient.invalidateQueries({ queryKey: ['admin', 'products'] })
  void queryClient.invalidateQueries({ queryKey: ['products'] })
}

export function AdminBrandsPage() {
  const queryClient = useQueryClient()
  const brandsQuery = useApiQuery({
    queryKey: ['admin', 'brands'],
    queryFn: () => BrandService.getAll(),
  })

  const [search, setSearch] = useState('')
  const [modalOpen, setModalOpen] = useState(false)
  const [editingBrand, setEditingBrand] = useState<Brand | null>(null)
  const [brandToDelete, setBrandToDelete] = useState<Brand | null>(null)

  const createMutation = useMutation({
    mutationFn: (data: BrandFormValues) => BrandService.create(data),
    onSuccess: () => invalidateBrandQueries(queryClient),
  })

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: ID; data: BrandFormValues }) => BrandService.update(id, data),
    onSuccess: () => invalidateBrandQueries(queryClient),
  })

  const deleteMutation = useMutation({
    mutationFn: (id: ID) => BrandService.delete(id),
    onSuccess: () => invalidateBrandQueries(queryClient),
  })

  const brands = useMemo(() => brandsQuery.data ?? [], [brandsQuery.data])
  const filteredBrands = useMemo(
    () =>
      brands.filter(
        (brand) =>
          brand.name.toLowerCase().includes(search.toLowerCase()) ||
          brand.slug.toLowerCase().includes(search.toLowerCase()) ||
          (brand.description ?? '').toLowerCase().includes(search.toLowerCase()),
      ),
    [brands, search],
  )

  const handleOpenAddModal = () => {
    setEditingBrand(null)
    setModalOpen(true)
  }

  const handleOpenEditModal = (brand: Brand) => {
    setEditingBrand(brand)
    setModalOpen(true)
  }

  const handleSubmitModal = async (data: BrandFormValues) => {
    if (editingBrand) {
      await updateMutation.mutateAsync({ id: editingBrand.id, data })
    } else {
      await createMutation.mutateAsync(data)
    }
  }

  const handleConfirmDelete = async () => {
    if (!brandToDelete) return
    await deleteMutation.mutateAsync(brandToDelete.id)
    setBrandToDelete(null)
  }

  if (brandsQuery.isLoading) {
    return (
      <div className="mx-auto max-w-container-max space-y-6">
        <LoadingState />
      </div>
    )
  }

  if (brandsQuery.isError) {
    return (
      <div className="mx-auto max-w-container-max space-y-6">
        <StateView
          title="Could not load brands"
          description="Unable to load brands from the API."
          actionLabel="Retry"
          onAction={() => void brandsQuery.refetch()}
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
            <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-950 dark:text-slate-100">Brands</h1>
            <p className="mt-2 max-w-2xl text-sm text-slate-600 dark:text-slate-400">
              Manage the brand labels, descriptions, and logos used throughout your storefront.
            </p>
          </div>
          <button
            type="button"
            onClick={handleOpenAddModal}
            className="inline-flex h-12 items-center justify-center gap-2 rounded-2xl bg-slate-950 px-5 text-sm font-semibold text-white transition hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-slate-200"
          >
            <Plus size={18} />
            Add New Brand
          </button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3">
        <div className="rounded-[28px] border border-slate-300 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-950">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-900 dark:bg-slate-900 dark:text-slate-100">
              <Tag size={20} />
            </div>
            <div>
              <p className="text-xs uppercase tracking-[0.2em] text-slate-600 dark:text-slate-400">Total Brands</p>
              <p className="mt-1 text-2xl font-bold text-slate-950 dark:text-slate-100">{brands.length}</p>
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
              placeholder="Search brands by name, slug, or description..."
              className="w-full rounded-2xl border border-slate-300 bg-slate-50 py-3 pl-11 pr-4 text-sm text-slate-900 outline-none transition focus:border-slate-400 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            Showing <span className="font-semibold text-slate-900 dark:text-slate-100">{filteredBrands.length}</span> of {brands.length} brands
          </p>
        </div>

        {filteredBrands.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-slate-300 py-12 text-center dark:border-slate-800">
            <Tag className="mx-auto text-slate-500" size={36} />
            <h3 className="mt-3 text-lg font-semibold text-slate-900 dark:text-slate-100">No Brands Found</h3>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              {search ? 'No brands matched your search criteria.' : 'Create your first brand to get started.'}
            </p>
            {!search ? (
              <button
                type="button"
                onClick={handleOpenAddModal}
                className="mt-4 inline-flex items-center gap-2 rounded-2xl bg-slate-950 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-slate-200"
              >
                <Plus size={16} />
                Add New Brand
              </button>
            ) : null}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-slate-700 dark:text-slate-300">
              <thead className="border-b border-slate-300 text-xs font-semibold uppercase tracking-wider text-slate-600 dark:border-slate-800 dark:text-slate-400">
                <tr>
                  <th className="pb-4 pl-2">Brand</th>
                  <th className="pb-4">Slug</th>
                  <th className="pb-4">Description</th>
                  <th className="pb-4 pr-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-300 dark:divide-slate-800/60">
                {filteredBrands.map((brand) => (
                  <tr key={brand.id} className="transition hover:bg-slate-50/50 dark:hover:bg-slate-900/40">
                    <td className="py-4 pl-2">
                      <div className="flex items-center gap-3">
                        {brand.logoUrl ? (
                          <SmartImage
                            alt={`${brand.name} logo`}
                            className="h-12 w-12 shrink-0 rounded-2xl border border-slate-300 dark:border-slate-800"
                            fallback={(
                              <span className={`flex h-full w-full items-center justify-center rounded-2xl bg-gradient-to-br ${brand.accent ?? 'from-amber-400 to-orange-600'} text-sm font-semibold text-white`}>
                                {brand.initials}
                              </span>
                            )}
                            imgClassName="h-full w-full object-contain"
                            src={resolveMediaUrl(brand.logoUrl)}
                          />
                        ) : (
                          <div className={`flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br ${brand.accent ?? 'from-amber-400 to-orange-600'} text-sm font-semibold text-white`}>
                            {brand.initials}
                          </div>
                        )}
                        <span className="font-medium text-slate-950 dark:text-slate-100">{brand.name}</span>
                      </div>
                    </td>
                    <td className="py-4">
                      <span className="inline-block rounded-xl bg-slate-100 px-3 py-1 font-mono text-xs text-slate-600 dark:bg-slate-900 dark:text-slate-400">
                        {brand.slug}
                      </span>
                    </td>
                    <td className="max-w-md truncate py-4 text-slate-600 dark:text-slate-400">
                      {brand.description || '—'}
                    </td>
                    <td className="py-4 pr-2 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => handleOpenEditModal(brand)}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-200 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800"
                        >
                          <Pencil size={14} />
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => setBrandToDelete(brand)}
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

      <BrandModal
        open={modalOpen}
        initialBrand={editingBrand}
        onClose={() => {
          setModalOpen(false)
          setEditingBrand(null)
        }}
        onSubmit={handleSubmitModal}
      />

      <ConfirmDialog
        open={brandToDelete !== null}
        title="Delete Brand?"
        description={`Are you sure you want to delete "${brandToDelete?.name}"? Products using this brand may be unassigned.`}
        confirmLabel="Delete Brand"
        variant="danger"
        onCancel={() => setBrandToDelete(null)}
        onConfirm={() => void handleConfirmDelete()}
      />
    </div>
  )
}
