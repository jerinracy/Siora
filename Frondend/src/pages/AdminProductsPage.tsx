import { useMemo, useState } from 'react'
import { AddProductModal } from '../components/admin/AddProductModal'
import { Product } from '../types/models'
import { Badge } from '../components/ui/Badge'
import { SmartImage } from '../components/ui/SmartImage'
import { useAdminCatalog } from '../context/AdminCatalogContext'

const getStatus = (product: Product) => {
  if (product.stock === 0) return 'Out Of Stock'
  return 'In Stock'
}

export function AdminProductsPage() {
  const { products, addProduct, updateProduct } = useAdminCatalog()
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<'All' | 'In Stock' | 'Out Of Stock'>('All')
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

  const filteredProducts = useMemo(
    () =>
      products.filter((product) => {
        const searchLower = search.toLowerCase()
        const status = getStatus(product)
        const matchesSearch =
          product.name.toLowerCase().includes(searchLower) ||
          product.category.toLowerCase().includes(searchLower) ||
          product.brand.toLowerCase().includes(searchLower)
        const matchesStatus = statusFilter === 'All' || status === statusFilter
        return matchesSearch && matchesStatus
      }),
    [products, search, statusFilter]
  )

  return (
    <div className="mx-auto max-w-container-max space-y-6">
      <div className="rounded-[32px] border border-slate-300 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-950">
        <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm uppercase tracking-[0.35em] text-slate-600 dark:text-slate-400">Products</p>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-950 dark:text-slate-100">Catalog management</h1>
          </div>
          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex h-12 items-center justify-center rounded-2xl bg-slate-950 px-5 text-sm font-semibold text-white transition hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-slate-200"
          >
            Add product
          </button>
        </div>

        <div className="grid gap-4 lg:grid-cols-[1fr_auto]">
          <label className="relative block">
            <span className="sr-only">Search products</span>
            <input
              className="w-full rounded-2xl border border-slate-300 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-slate-400 focus:bg-white dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100 dark:focus:bg-slate-900 dark:focus:border-slate-700 dark:focus:text-slate-100"
              placeholder="Search by name, SKU, category"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </label>
          <div className="inline-flex flex-wrap gap-2">
            {['All', 'In Stock', 'Out Of Stock'].map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => setStatusFilter(option as typeof statusFilter)}
                className={`rounded-full px-4 py-2 text-sm font-medium transition ${
                  statusFilter === option
                    ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-950'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                {option}
              </button>
            ))}
          </div>
        </div>
      </div>

      <section className="overflow-hidden rounded-[32px] border border-slate-300 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-950">
        <div className="overflow-x-auto">
          <table className="min-w-full text-left text-sm text-slate-700 dark:text-slate-300">
            <thead className="border-b border-slate-300 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
              <tr>
                <th className="px-6 py-4">Product</th>
                <th className="px-6 py-4">Category</th>
                <th className="px-6 py-4">Price</th>
                <th className="px-6 py-4">Stock</th>
                <th className="px-6 py-4">Status</th>
                <th className="px-6 py-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredProducts.map((product) => {
                const status = getStatus(product)
                return (
                  <tr key={product.id} className="border-b border-slate-300 last:border-0 dark:border-slate-800">
                    <td className="px-6 py-5">
                      <div className="flex items-center gap-4">
                        <SmartImage
                          alt={product.name}
                          className="h-14 w-14 shrink-0 rounded-3xl"
                          imgClassName="h-full w-full object-cover"
                          src={product.imageUrl}
                        />
                        <div>
                          <p className="font-semibold text-slate-900 dark:text-slate-100">{product.name}</p>
                          <p className="text-xs text-slate-600 dark:text-slate-400">{product.brand}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-5">{product.category}</td>
                    <td className="px-6 py-5">৳{product.price.toFixed(0)}</td>
                    <td className="px-6 py-5">{product.stock}</td>
                    <td className="px-6 py-5">
                      <Badge variant={status === 'In Stock' ? 'success' : 'danger'}>{status}</Badge>
                    </td>
                    <td className="px-6 py-5 text-right">
                      <button
                        type="button"
                        onClick={() => openEditModal(product)}
                        className="rounded-full border border-slate-300 px-4 py-2 text-xs font-semibold uppercase tracking-[0.2em] text-slate-700 transition hover:bg-slate-200 dark:border-slate-800 dark:text-slate-200 dark:hover:bg-slate-900"
                      >
                        Edit
                      </button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </section>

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
