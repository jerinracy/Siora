import { useMemo, useState } from 'react'
import {
  AlertTriangle,
  CheckCircle2,
  Package,
  PackageOpen,
  Pencil,
  Plus,
  Search,
  X,
  XCircle,
} from 'lucide-react'
import { AddProductModal } from '../components/admin/AddProductModal'
import { Product } from '../types/models'
import { Badge } from '../components/ui/Badge'
import { SmartImage } from '../components/ui/SmartImage'
import { useAdminCatalog } from '../context/AdminCatalogContext'
import { AdminPageHeader } from '../components/admin/AdminPageHeader'
import { AdminStatCard } from '../components/admin/AdminStatCard'
import { formatCurrency } from '../utils/format'

type StatusFilter = 'All' | 'In Stock' | 'Out Of Stock'

const getProductStatus = (product: Product): 'In Stock' | 'Out Of Stock' => {
  return product.stock === 0 ? 'Out Of Stock' : 'In Stock'
}

export function AdminProductsPage() {
  const { products, addProduct, updateProduct } = useAdminCatalog()
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('All')
  const [productModalOpen, setProductModalOpen] = useState(false)
  const [editingProduct, setEditingProduct] = useState<Product | null>(null)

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
  }

  const handleProductSubmit = async (product: Product) => {
    if (editingProduct) {
      await updateProduct(product)
      return
    }
    await addProduct(product)
  }

  const totalCount = products.length
  const inStockCount = useMemo(() => products.filter((p) => p.stock > 0).length, [products])
  const lowStockCount = useMemo(
    () => products.filter((p) => p.stock > 0 && p.stock <= 5).length,
    [products]
  )
  const outOfStockCount = useMemo(() => products.filter((p) => p.stock === 0).length, [products])

  const filteredProducts = useMemo(() => {
    const searchLower = search.trim().toLowerCase()
    return products.filter((product) => {
      const status = getProductStatus(product)
      const matchesSearch =
        !searchLower ||
        product.name.toLowerCase().includes(searchLower) ||
        (product.category && product.category.toLowerCase().includes(searchLower)) ||
        (product.brand && product.brand.toLowerCase().includes(searchLower)) ||
        (product.slug && product.slug.toLowerCase().includes(searchLower))
      const matchesStatus = statusFilter === 'All' || status === statusFilter
      return matchesSearch && matchesStatus
    })
  }, [products, search, statusFilter])

  const resetFilters = () => {
    setSearch('')
    setStatusFilter('All')
  }

  return (
    <div className="mx-auto flex max-w-container-max flex-col gap-4 pb-8">
      {/* ── Page Header (Clean, no hint text) ─────────────────────────────── */}
      <AdminPageHeader eyebrow="Catalog Management" title="Products">
        <button
          type="button"
          onClick={openAddModal}
          className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-slate-200"
        >
          <Plus size={15} />
          <span>Add Product</span>
        </button>
      </AdminPageHeader>

      {/* ── Prominent KPI Stat Strip ──────────────────────────────────────── */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <AdminStatCard
          label="Total Products"
          value={totalCount}
          variant="purple"
          icon={<Package />}
        />
        <AdminStatCard
          label="In Stock"
          value={inStockCount}
          variant="green"
          icon={<CheckCircle2 />}
        />
        <AdminStatCard
          label="Low Stock (≤5)"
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

      {/* ── Search & Filter Controls ──────────────────────────────────────── */}
      <div className="flex flex-col gap-2.5 rounded-xl border border-slate-200/80 bg-white p-3 shadow-xs dark:border-slate-800 dark:bg-slate-900 sm:flex-row sm:items-center sm:justify-between">
        {/* Search input with icons */}
        <div className="relative flex-1 sm:max-w-md">
          <Search
            size={15}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
          />
          <input
            type="text"
            className="w-full rounded-lg border border-slate-200 bg-slate-50/80 py-1.5 pl-8 pr-8 text-xs text-slate-900 outline-none transition focus:border-champagne-gold focus:bg-white dark:border-slate-800 dark:bg-slate-800/80 dark:text-slate-100 dark:focus:border-champagne-gold dark:focus:bg-slate-800"
            placeholder="Search by product name, brand, category..."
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

        {/* Status Filter Segmented Buttons */}
        <div className="inline-flex items-center rounded-lg border border-slate-200/80 bg-slate-50 p-0.5 dark:border-slate-800 dark:bg-slate-800/60">
          {(['All', 'In Stock', 'Out Of Stock'] as StatusFilter[]).map((option) => {
            const isActive = statusFilter === option
            const count =
              option === 'All'
                ? totalCount
                : option === 'In Stock'
                  ? inStockCount
                  : outOfStockCount

            return (
              <button
                key={option}
                type="button"
                onClick={() => setStatusFilter(option)}
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-all duration-150 ${
                  isActive
                    ? 'bg-white text-slate-950 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                    : 'text-slate-600 hover:text-slate-950 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                <span>{option}</span>
                <span
                  className={`rounded-full px-1.5 text-[10px] font-semibold ${
                    isActive
                      ? 'bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-200'
                      : 'bg-slate-200/70 text-slate-600 dark:bg-slate-700 dark:text-slate-300'
                  }`}
                >
                  {count}
                </span>
              </button>
            )
          })}
        </div>
      </div>

      {/* ── Products Data Table ───────────────────────────────────────────── */}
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
                    <div className="mx-auto flex max-w-sm flex-col items-center justify-center">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-400 dark:bg-slate-800 dark:text-slate-500">
                        <PackageOpen size={20} />
                      </div>
                      <p className="mt-2 text-xs font-semibold text-slate-800 dark:text-slate-200">
                        No products match your criteria
                      </p>
                      {search || statusFilter !== 'All' ? (
                        <button
                          type="button"
                          onClick={resetFilters}
                          className="mt-3 rounded-lg border border-slate-300 px-3 py-1 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                        >
                          Clear Filters
                        </button>
                      ) : null}
                    </div>
                  </td>
                </tr>
              ) : (
                filteredProducts.map((product) => {
                  const status = getProductStatus(product)
                  const isLowStock = product.stock > 0 && product.stock <= 5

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
                          {isLowStock ? (
                            <span className="inline-flex items-center rounded-full bg-amber-50 px-1.5 py-0.2 text-[9px] font-semibold text-amber-700 dark:bg-amber-950/40 dark:text-amber-400">
                              Low
                            </span>
                          ) : null}
                        </div>
                      </td>

                      <td className="px-4 py-2.5">
                        <Badge
                          variant={status === 'In Stock' ? 'success' : 'danger'}
                          className="px-2 py-0.5 text-[9px] tracking-wider"
                        >
                          {status}
                        </Badge>
                      </td>

                      <td className="px-4 py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => openEditModal(product)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200/90 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 shadow-2xs transition hover:border-champagne-gold hover:text-champagne-gold dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-champagne-gold dark:hover:text-amber-400"
                        >
                          <Pencil size={11} />
                          <span>Edit</span>
                        </button>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ── Add/Edit Product Modal ────────────────────────────────────────── */}
      <AddProductModal
        open={productModalOpen}
        onClose={closeProductModal}
        onSubmit={handleProductSubmit}
        existingProducts={products}
        product={editingProduct}
      />
    </div>
  )
}
