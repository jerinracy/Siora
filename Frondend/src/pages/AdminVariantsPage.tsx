import { useMemo, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import {
  Layers,
  Plus,
  Search,
  Pencil,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  Package,
  Sparkles,
  FileText,
  DollarSign,
} from 'lucide-react'
import { useApiQuery } from '../hooks/useApiQuery'
import { ProductService } from '../api/services/ProductService'
import { VariantService } from '../api/services/VariantService'
import { AdminPageHeader } from '../components/admin/AdminPageHeader'
import { AdminStatCard } from '../components/admin/AdminStatCard'
import { VariantModal } from '../components/admin/VariantModal'
import { ConfirmDialog } from '../components/ui/ConfirmDialog'
import { LoadingState, StateView } from '../components/common/StateView'
import { formatCurrency } from '../utils/format'
import type { ID, Product, ProductVariant } from '../types/models'

export function AdminVariantsPage() {
  const queryClient = useQueryClient()
  const [productSearch, setProductSearch] = useState('')
  const [selectedProductId, setSelectedProductId] = useState<ID | null>(null)
  const [variantModalOpen, setVariantModalOpen] = useState(false)
  const [editingVariant, setEditingVariant] = useState<ProductVariant | null>(null)
  const [variantToDelete, setVariantToDelete] = useState<ProductVariant | null>(null)

  // Fetch all products
  const productsQuery = useApiQuery({
    queryKey: ['admin', 'products'],
    queryFn: () => ProductService.getAll(),
  })

  // Fetch all variants
  const variantsQuery = useApiQuery({
    queryKey: ['admin', 'variants'],
    queryFn: () => VariantService.getAll(),
  })

  const products = productsQuery.data ?? []
  const allVariants = variantsQuery.data ?? []

  // Mutations
  const createVariantMutation = useMutation({
    mutationFn: ({ productId, data }: { productId: ID; data: Partial<ProductVariant> }) =>
      VariantService.create(productId, data),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'variants'] })
      void queryClient.invalidateQueries({ queryKey: ['admin', 'products'] })
      void queryClient.invalidateQueries({ queryKey: ['product'] })
    },
  })

  const updateVariantMutation = useMutation({
    mutationFn: ({ variantId, data }: { variantId: ID; data: Partial<ProductVariant> }) =>
      VariantService.update(variantId, data),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'variants'] })
      void queryClient.invalidateQueries({ queryKey: ['admin', 'products'] })
      void queryClient.invalidateQueries({ queryKey: ['product'] })
    },
  })

  const deleteVariantMutation = useMutation({
    mutationFn: (variantId: ID) => VariantService.delete(variantId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'variants'] })
      void queryClient.invalidateQueries({ queryKey: ['admin', 'products'] })
      void queryClient.invalidateQueries({ queryKey: ['product'] })
    },
  })

  // Filter products by search
  const filteredProducts = useMemo(() => {
    const q = productSearch.toLowerCase().trim()
    if (!q) return products
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.brand.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
    )
  }, [products, productSearch])

  // Set default selected product once products load
  const activeProduct = useMemo(() => {
    if (selectedProductId) {
      const found = products.find((p) => p.id === selectedProductId)
      if (found) return found
    }
    return filteredProducts[0] ?? null
  }, [products, selectedProductId, filteredProducts])

  // Variants for selected product
  const productVariants = useMemo(() => {
    if (!activeProduct) return []
    return allVariants.filter((v) => Number(v.productId) === Number(activeProduct.id))
  }, [allVariants, activeProduct])

  // Metrics
  const totalVariantsCount = allVariants.length
  const inStockVariantsCount = allVariants.filter((v) => v.stock > 0).length
  const outOfStockVariantsCount = allVariants.filter((v) => v.stock <= 0).length
  const productsWithVariantsCount = new Set(allVariants.map((v) => v.productId)).size

  const handleOpenAddVariant = () => {
    setEditingVariant(null)
    setVariantModalOpen(true)
  }

  const handleOpenEditVariant = (variant: ProductVariant) => {
    setEditingVariant(variant)
    setVariantModalOpen(true)
  }

  const handleVariantModalSubmit = async (data: Partial<ProductVariant>, productId: ID) => {
    if (editingVariant) {
      await updateVariantMutation.mutateAsync({ variantId: editingVariant.id, data })
    } else {
      await createVariantMutation.mutateAsync({ productId, data })
    }
  }

  const handleDeleteVariantConfirm = async () => {
    if (!variantToDelete) return
    await deleteVariantMutation.mutateAsync(variantToDelete.id)
    setVariantToDelete(null)
  }

  return (
    <div className="space-y-4">
      {/* Page Header */}
      <AdminPageHeader title="Product Variants">
        <button
          type="button"
          onClick={handleOpenAddVariant}
          className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs transition hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-slate-200"
        >
          <Plus size={14} />
          Add Variant
        </button>
      </AdminPageHeader>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <AdminStatCard
          label="Total Variants"
          value={totalVariantsCount}
          variant="purple"
          icon={<Layers />}
        />
        <AdminStatCard
          label="In Stock Variants"
          value={inStockVariantsCount}
          variant="green"
          icon={<CheckCircle2 />}
        />
        <AdminStatCard
          label="Out of Stock"
          value={outOfStockVariantsCount}
          variant="peach"
          icon={<AlertTriangle />}
        />
        <AdminStatCard
          label="Products With Variants"
          value={productsWithVariantsCount}
          variant="blue"
          icon={<Package />}
        />
      </div>

      {/* Master-Detail Layout */}
      <div className="grid gap-4 lg:grid-cols-[280px_1fr]">
        {/* Left Side: Product Selector */}
        <aside className="rounded-xl border border-slate-200/80 bg-white p-3.5 shadow-xs dark:border-slate-800 dark:bg-slate-900 flex flex-col h-fit max-h-[80vh]">
          <div className="pb-2.5 border-b border-slate-100 dark:border-slate-800">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
              Select Product
            </h3>
            <div className="relative mt-2">
              <Search
                size={13}
                className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                type="text"
                placeholder="Search products..."
                value={productSearch}
                onChange={(e) => setProductSearch(e.target.value)}
                className="w-full rounded-lg border border-slate-200/80 bg-slate-50/50 py-1.5 pl-8 pr-2.5 text-xs text-slate-900 outline-none transition focus:border-slate-400 focus:bg-white dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
          </div>

          <div className="mt-2.5 space-y-1 overflow-y-auto flex-1 custom-scrollbar pr-1">
            {productsQuery.isLoading ? (
              <div className="py-6 text-center text-xs text-slate-400">Loading products...</div>
            ) : filteredProducts.length === 0 ? (
              <div className="py-6 text-center text-xs text-slate-400">No products found</div>
            ) : (
              filteredProducts.map((p) => {
                const isSelected = activeProduct?.id === p.id
                const pVariantCount = allVariants.filter(
                  (v) => Number(v.productId) === Number(p.id)
                ).length

                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setSelectedProductId(p.id)}
                    className={`flex w-full items-center gap-2.5 rounded-lg p-2 text-left transition ${
                      isSelected
                        ? 'bg-slate-900 text-white shadow-2xs dark:bg-slate-100 dark:text-slate-950'
                        : 'hover:bg-slate-100 dark:hover:bg-slate-800/60 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <div className="h-9 w-9 shrink-0 overflow-hidden rounded-md border border-slate-200/60 bg-white">
                      <img
                        src={p.imageUrl}
                        alt=""
                        className="h-full w-full object-cover"
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="truncate text-xs font-semibold leading-tight">{p.name}</p>
                      <p
                        className={`text-[10px] truncate ${
                          isSelected ? 'text-slate-300 dark:text-slate-600' : 'text-slate-400'
                        }`}
                      >
                        {p.brand} • {formatCurrency(p.price)}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                        isSelected
                          ? 'bg-white/20 text-white dark:bg-slate-900/20 dark:text-slate-900'
                          : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                      }`}
                    >
                      {pVariantCount}
                    </span>
                  </button>
                )
              })
            )}
          </div>
        </aside>

        {/* Right Side: Variants Table for the Selected Product */}
        <section className="rounded-xl border border-slate-200/80 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900 sm:p-5">
          {activeProduct ? (
            <div>
              {/* Product Info Bar */}
              <div className="flex flex-col gap-3 pb-4 border-b border-slate-100 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-3">
                  <div className="h-12 w-12 shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-white shadow-2xs">
                    <img
                      src={activeProduct.imageUrl}
                      alt={activeProduct.name}
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                        {activeProduct.name}
                      </h2>
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                        Base: {formatCurrency(activeProduct.price)}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500">
                      Brand: <span className="font-medium text-slate-700 dark:text-slate-300">{activeProduct.brand}</span> | Category: <span className="font-medium text-slate-700 dark:text-slate-300">{activeProduct.category}</span>
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setEditingVariant(null)
                    setVariantModalOpen(true)
                  }}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  <Plus size={13} />
                  Add Variant for this Product
                </button>
              </div>

              {/* Variants Table */}
              <div className="mt-4">
                {productVariants.length === 0 ? (
                  <div className="py-12 text-center">
                    <Layers size={36} className="mx-auto text-slate-300 dark:text-slate-700" />
                    <h4 className="mt-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                      No variants configured yet
                    </h4>
                    <p className="mt-1 text-xs text-slate-500">
                      Add size options (e.g. 50ml, 100ml, 200ml) with individual stock counts and descriptions.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingVariant(null)
                        setVariantModalOpen(true)
                      }}
                      className="mt-3.5 inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-950"
                    >
                      <Plus size={14} />
                      Add First Variant
                    </button>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-slate-100 bg-slate-50/75 text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-900/50">
                        <tr>
                          <th className="px-3.5 py-2.5">Variant / Size</th>
                          <th className="px-3.5 py-2.5">Stock</th>
                          <th className="px-3.5 py-2.5">Price</th>
                          <th className="px-3.5 py-2.5">Image</th>
                          <th className="px-3.5 py-2.5">Description</th>
                          <th className="px-3.5 py-2.5">Status</th>
                          <th className="px-3.5 py-2.5 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                        {productVariants.map((variant) => (
                          <tr
                            key={variant.id}
                            className="transition hover:bg-slate-50/50 dark:hover:bg-slate-800/30"
                          >
                            <td className="px-3.5 py-2.5">
                              <div>
                                <span className="font-bold text-slate-900 dark:text-slate-100">
                                  {variant.name}
                                </span>
                                {variant.sku && (
                                  <p className="font-mono text-[10px] text-slate-400">
                                    SKU: {variant.sku}
                                  </p>
                                )}
                              </div>
                            </td>

                            <td className="px-3.5 py-2.5">
                              <span
                                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                  variant.stock > 10
                                    ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400'
                                    : variant.stock > 0
                                    ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400'
                                    : 'bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-400'
                                }`}
                              >
                                {variant.stock} in stock
                              </span>
                            </td>

                            <td className="px-3.5 py-2.5">
                              {variant.price !== undefined && variant.price !== null ? (
                                <div>
                                  <span className="font-semibold text-slate-900 dark:text-slate-100">
                                    {formatCurrency(variant.price)}
                                  </span>
                                  {variant.compareAtPrice && (
                                    <span className="ml-1 text-[10px] text-slate-400 line-through">
                                      {formatCurrency(variant.compareAtPrice)}
                                    </span>
                                  )}
                                </div>
                              ) : (
                                <span className="text-[11px] text-slate-400">
                                  Default ({formatCurrency(activeProduct.price)})
                                </span>
                              )}
                            </td>

                            <td className="px-3.5 py-2.5">
                              {variant.imageUrl ? (
                                <div className="h-8 w-8 overflow-hidden rounded-md border border-slate-200">
                                  <img
                                    src={variant.imageUrl}
                                    alt=""
                                    className="h-full w-full object-cover"
                                  />
                                </div>
                              ) : (
                                <span className="text-[10px] text-slate-400 italic">Product image</span>
                              )}
                            </td>

                            <td className="px-3.5 py-2.5">
                              {variant.description ? (
                                <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-medium text-blue-700 dark:bg-blue-950/40 dark:text-blue-400">
                                  <Sparkles size={10} />
                                  Custom Text
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                                  Inherits Base
                                </span>
                              )}
                            </td>

                            <td className="px-3.5 py-2.5">
                              {variant.isActive ? (
                                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-medium text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400">
                                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                                  Active
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                                  Disabled
                                </span>
                              )}
                            </td>

                            <td className="px-3.5 py-2.5 text-right">
                              <div className="flex items-center justify-end gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => handleOpenEditVariant(variant)}
                                  className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 shadow-2xs hover:bg-slate-50 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                                  title="Edit variant"
                                >
                                  <Pencil size={12} />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setVariantToDelete(variant)}
                                  className="flex h-7 w-7 items-center justify-center rounded-lg border border-red-200 bg-red-50/50 text-red-600 shadow-2xs hover:bg-red-100/50 dark:border-red-900/40 dark:bg-red-950/20"
                                  title="Delete variant"
                                >
                                  <Trash2 size={12} />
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
            </div>
          ) : (
            <div className="py-12 text-center text-xs text-slate-400">
              Please select a product from the list to view and manage its variants.
            </div>
          )}
        </section>
      </div>

      {/* Add / Edit Variant Modal */}
      <VariantModal
        open={variantModalOpen}
        onClose={() => {
          setVariantModalOpen(false)
          setEditingVariant(null)
        }}
        onSubmit={handleVariantModalSubmit}
        variant={editingVariant}
        products={products}
        defaultProductId={activeProduct?.id}
        isLoading={createVariantMutation.isPending || updateVariantMutation.isPending}
      />

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        open={variantToDelete !== null}
        title="Delete Variant?"
        description={`Are you sure you want to delete the "${variantToDelete?.name}" variant? This action cannot be undone.`}
        confirmLabel="Delete Variant"
        variant="danger"
        onCancel={() => setVariantToDelete(null)}
        onConfirm={() => void handleDeleteVariantConfirm()}
      />
    </div>
  )
}

