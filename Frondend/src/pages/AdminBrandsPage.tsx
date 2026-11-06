import { useMemo, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { CheckCircle2, Pencil, Plus, Search, Tag, Trash2, X } from 'lucide-react'
import { BrandService } from '../api/services/BrandService'
import { resolveMediaUrl } from '../api/utils/mediaUrl'
import { BrandModal, type BrandFormValues } from '../components/admin/BrandModal'
import { LoadingState, StateView } from '../components/common/StateView'
import { ConfirmDialog } from '../components/ui/ConfirmDialog'
import { SmartImage } from '../components/ui/SmartImage'
import { useApiQuery } from '../hooks/useApiQuery'
import { AdminPageHeader } from '../components/admin/AdminPageHeader'
import { AdminStatCard } from '../components/admin/AdminStatCard'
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
    return <LoadingState />
  }

  if (brandsQuery.isError) {
    return (
      <StateView
        title="Could not load brands"
        description="Unable to load brands from the API."
        actionLabel="Retry"
        onAction={() => void brandsQuery.refetch()}
        icon="error"
      />
    )
  }

  return (
    <div className="mx-auto flex max-w-container-max flex-col gap-4 pb-8">
      {/* ── Page Header (Clean, no hint text) ─────────────────────────────── */}
      <AdminPageHeader eyebrow="Catalog Management" title="Brands">
        <button
          type="button"
          onClick={handleOpenAddModal}
          className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-slate-200"
        >
          <Plus size={15} />
          <span>Add Brand</span>
        </button>
      </AdminPageHeader>

      {/* ── Prominent KPI Cards ───────────────────────────────────────────── */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <AdminStatCard
          label="Total Brands"
          value={brands.length}
          variant="purple"
          icon={<Tag />}
        />
        <AdminStatCard
          label="With Brand Logo"
          value={brands.filter((b) => !!b.logoUrl).length}
          variant="blue"
          icon={<CheckCircle2 />}
        />
        <AdminStatCard
          label="Filtered Count"
          value={filteredBrands.length}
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
            placeholder="Search brands by name, slug, or description..."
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
          Showing <span className="font-semibold text-slate-900 dark:text-slate-100">{filteredBrands.length}</span> of {brands.length}
        </p>
      </div>

      {/* ── Brands Data Table ─────────────────────────────────────────────── */}
      <div className="overflow-hidden rounded-xl border border-slate-200/80 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/60 text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-500">
                <th className="px-4 py-3 font-semibold">Brand</th>
                <th className="px-4 py-3 font-semibold">Slug</th>
                <th className="px-4 py-3 font-semibold">Description</th>
                <th className="px-4 py-3 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
              {filteredBrands.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-10 text-center">
                    <div className="mx-auto flex max-w-sm flex-col items-center justify-center">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-400 dark:bg-slate-800 dark:text-slate-500">
                        <Tag size={20} />
                      </div>
                      <p className="mt-2 text-xs font-semibold text-slate-800 dark:text-slate-200">
                        No brands found
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        {search ? 'No brands matched your search criteria.' : 'Create your first brand to get started.'}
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
                filteredBrands.map((brand) => (
                  <tr
                    key={brand.id}
                    className="group transition-colors hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                  >
                    <td className="px-4 py-2.5">
                      <div className="flex items-center gap-2.5">
                        {brand.logoUrl ? (
                          <SmartImage
                            alt={`${brand.name} logo`}
                            className="h-9 w-9 shrink-0 rounded-lg border border-slate-200/80 bg-white p-0.5 dark:border-slate-800 dark:bg-slate-800"
                            fallback={(
                              <span className={`flex h-full w-full items-center justify-center rounded-lg bg-gradient-to-br ${brand.accent ?? 'from-amber-400 to-orange-600'} text-[11px] font-bold text-white`}>
                                {brand.initials}
                              </span>
                            )}
                            imgClassName="h-full w-full object-contain"
                            src={resolveMediaUrl(brand.logoUrl)}
                          />
                        ) : (
                          <div className={`flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br ${brand.accent ?? 'from-amber-400 to-orange-600'} text-[11px] font-bold text-white`}>
                            {brand.initials}
                          </div>
                        )}
                        <span className="font-semibold text-slate-900 transition-colors group-hover:text-champagne-gold dark:text-slate-100">
                          {brand.name}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-2.5">
                      <span className="inline-block rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[11px] text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                        {brand.slug}
                      </span>
                    </td>
                    <td className="max-w-md truncate px-4 py-2.5 text-slate-500 dark:text-slate-400">
                      {brand.description || '—'}
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleOpenEditModal(brand)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200/90 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 shadow-2xs transition hover:border-champagne-gold hover:text-champagne-gold dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-champagne-gold dark:hover:text-amber-400"
                        >
                          <Pencil size={11} />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setBrandToDelete(brand)}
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
