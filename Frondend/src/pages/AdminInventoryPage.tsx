import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  AlertTriangle,
  Box,
  CheckCircle2,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
  XCircle,
} from 'lucide-react'
import { AddProductModal } from '../components/admin/AddProductModal'
import { formatCurrency } from '../utils/format'
import { Badge } from '../components/ui/Badge'
import { ConfirmDialog } from '../components/ui/ConfirmDialog'
import { SmartImage } from '../components/ui/SmartImage'
import { useAdminCatalog } from '../context/AdminCatalogContext'
import { AdminPageHeader } from '../components/admin/AdminPageHeader'
import { AdminStatCard } from '../components/admin/AdminStatCard'
import type { ID, Product } from '../types/models'

const inventoryStatus = (stock: number) => {
  if (stock === 0) return 'Out Of Stock'
  return 'In Stock'
}

export function AdminInventoryPage() {
  const { products, isLoading, addProduct, updateProduct, removeProduct } = useAdminCatalog()
  const [productToDelete, setProductToDelete] = useState<{ id: ID; name: string } | null>(null)
  const [productModalOpen, setProductModalOpen] = useState(false)
  const [editingProduct, setEditingProduct] = useState<Product | null>(null)
  const [search, setSearch] = useState('')
  const [searchParams, setSearchParams] = useSearchParams()
  const requestedProductId = searchParams.get('product')

  const requestedProduct = requestedProductId
    ? products.find((product) => String(product.id) === requestedProductId)
    : undefined
  const missingRequestedProduct = Boolean(requestedProductId) && !isLoading && !requestedProduct

  const activeProduct = requestedProduct ?? editingProduct
  const isProductModalOpen = productModalOpen || Boolean(requestedProduct)

  const openAddModal = () => {
    setEditingProduct(null)
    setProductModalOpen(true)
  }

  const openEditModal = (product: Product) => {
    setEditingProduct(product)
    setProductModalOpen(true)
  }

  const closeProductModal = () => {
    setProductModalOpen(false)
    setEditingProduct(null)
    if (requestedProductId) setSearchParams({}, { replace: true })
  }

  const handleProductSubmit = async (product: Product) => {
    if (activeProduct) {
      await updateProduct(product)
      return
    }
    await addProduct(product)
  }

  const inStockCount = useMemo(() => products.filter((p) => p.stock > 0).length, [products])
  const lowStockCount = useMemo(
    () => products.filter((product) => product.stock > 0 && product.stock < 10).length,
    [products]
  )
  const outOfStockCount = useMemo(
    () => products.filter((product) => product.stock === 0).length,
    [products]
  )

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return products
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        (p.brand && p.brand.toLowerCase().includes(q)) ||
        (p.category && p.category.toLowerCase().includes(q)) ||
        (p.slug && p.slug.toLowerCase().includes(q))
    )
  }, [products, search])

  const confirmDelete = () => {
    if (!productToDelete) return
    removeProduct(productToDelete.id)
    setProductToDelete(null)
  }

  return (
    <div className="mx-auto flex max-w-container-max flex-col gap-4 pb-8">
      {missingRequestedProduct && (
        <div
          role="status"
          className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs font-medium text-amber-800 dark:border-amber-800/50 dark:bg-amber-950/30 dark:text-amber-300"
        >
          That product is no longer available.
        </div>
      )}

      {/* ── Page Header (Clean, no hint text) ─────────────────────────────── */}
      <AdminPageHeader eyebrow="Stock Control" title="Inventory">
        <button
          type="button"
          onClick={openAddModal}
          className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-slate-200"
        >
          <Plus size={15} />
          <span>Add Product</span>
        </button>
      </AdminPageHeader>

      {/* ── Prominent KPI Cards ───────────────────────────────────────────── */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <AdminStatCard
          label="Total SKUs"
          value={products.length}
          variant="purple"
          icon={<Box />}
        />
        <AdminStatCard
          label="In Stock"
          value={inStockCount}
          variant="green"
          icon={<CheckCircle2 />}
        />
        <AdminStatCard
          label="Low Stock (<10)"
          value={lowStockCount}
          variant="peach"
          icon={<AlertTriangle />}
        />
        <AdminStatCard
          label="Out of Stock"
          value={outOfStockCount}
          variant="slate"
          icon={<XCircle />}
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
            placeholder="Search inventory by name, brand, category..."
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
          Showing <span className="font-semibold text-slate-900 dark:text-slate-100">{filteredProducts.length}</span> of {products.length} SKUs
        </p>
      </div>

      {/* ── Inventory Data Table ──────────────────────────────────────────── */}
      <div className="overflow-hidden rounded-xl border border-slate-200/80 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/60 text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-500">
                <th className="px-4 py-3 font-semibold">Product</th>
                <th className="px-4 py-3 font-semibold">Category</th>
                <th className="px-4 py-3 font-semibold">Price</th>
                <th className="px-4 py-3 font-semibold">Stock</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
              {filteredProducts.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center">
                    <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      No matching products in inventory
                    </p>
                  </td>
                </tr>
              ) : (
                filteredProducts.map((product) => {
                  const isLow = product.stock > 0 && product.stock < 10

                  return (
                    <tr
                      key={product.id}
                      className="group transition-colors hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                    >
                      <td className="px-4 py-2.5">
                        <div className="flex items-center gap-2.5">
                          <div className="h-9 w-9 shrink-0 overflow-hidden rounded-lg border border-slate-200/80 bg-slate-50 dark:border-slate-800 dark:bg-slate-800">
                            <SmartImage
                              alt={product.name}
                              className="h-full w-full object-cover"
                              src={product.imageUrl}
                            />
                          </div>
                          <div className="min-w-0">
                            <p
                              className="truncate font-semibold text-slate-900 transition-colors group-hover:text-champagne-gold dark:text-slate-100"
                              title={product.name}
                            >
                              {product.name}
                            </p>
                            <p className="truncate text-[10px] text-slate-500 dark:text-slate-400">
                              {product.brand || 'SIORA'}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-2.5 text-slate-600 dark:text-slate-300">
                        <span className="inline-flex rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                          {product.category || 'General'}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 font-bold text-slate-900 dark:text-slate-100">
                        {formatCurrency(product.price)}
                      </td>
                      <td className="px-4 py-2.5">
                        <div className="flex items-center gap-1.5">
                          <span className="font-semibold text-slate-800 dark:text-slate-200">
                            {product.stock}
                          </span>
                          {isLow ? (
                            <span className="inline-flex items-center rounded-full bg-amber-50 px-1.5 py-0.2 text-[9px] font-semibold text-amber-700 dark:bg-amber-950/40 dark:text-amber-400">
                              Low
                            </span>
                          ) : null}
                        </div>
                      </td>
                      <td className="px-4 py-2.5">
                        <Badge
                          variant={product.stock === 0 ? 'danger' : 'success'}
                          className="px-2 py-0.5 text-[9px] tracking-wider"
                        >
                          {inventoryStatus(product.stock)}
                        </Badge>
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditModal(product)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200/90 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 shadow-2xs transition hover:border-champagne-gold hover:text-champagne-gold dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-champagne-gold dark:hover:text-amber-400"
                          >
                            <Pencil size={11} />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setProductToDelete({ id: product.id, name: product.name })
                            }
                            className="inline-flex items-center gap-1 rounded-lg border border-red-200/80 bg-white px-2.5 py-1 text-xs font-semibold text-red-600 shadow-2xs transition hover:bg-red-50 dark:border-red-900/50 dark:bg-slate-900 dark:text-red-400 dark:hover:bg-red-950/30"
                          >
                            <Trash2 size={11} />
                            <span>Delete</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      <AddProductModal
        open={isProductModalOpen}
        onClose={closeProductModal}
        onSubmit={handleProductSubmit}
        existingProducts={products}
        product={activeProduct}
      />

      <ConfirmDialog
        open={productToDelete !== null}
        title="Delete product?"
        description={
          <>
            You are about to remove{' '}
            <span className="font-semibold text-slate-700 dark:text-slate-200">
              {productToDelete?.name}
            </span>{' '}
            from inventory. This action cannot be undone.
          </>
        }
        confirmLabel="Delete"
        cancelLabel="Keep product"
        variant="danger"
        onConfirm={confirmDelete}
        onCancel={() => setProductToDelete(null)}
      />
    </div>
  )
}
