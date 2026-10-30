import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Trash2 } from 'lucide-react'
import { AddProductModal } from '../components/admin/AddProductModal'
import { formatCurrency } from '../utils/format'
import { Badge } from '../components/ui/Badge'
import { ConfirmDialog } from '../components/ui/ConfirmDialog'
import { SmartImage } from '../components/ui/SmartImage'
import { useAdminCatalog } from '../context/AdminCatalogContext'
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
  const [searchParams, setSearchParams] = useSearchParams()
  const requestedProductId = searchParams.get('product')

  // Deep link from a notification: /admin/inventory?product=<id> opens that SKU.
  // Derived from the URL rather than copied into state, so the modal and the
  // link that opened it can never disagree.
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

  const lowStockCount = useMemo(
    () => products.filter((product) => product.stock < 10).length,
    [products]
  )

  const confirmDelete = () => {
    if (!productToDelete) return
    removeProduct(productToDelete.id)
    setProductToDelete(null)
  }

  return (
    <main className="mx-auto max-w-container-max space-y-6">
      {missingRequestedProduct && (
        <p
          role="status"
          className="rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:border-amber-800/50 dark:bg-amber-950/30 dark:text-amber-300"
        >
          That product is no longer available.
        </p>
      )}
      <section className="rounded-[32px] border border-slate-300 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-950">
        <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
          <div>
            <p className="text-sm uppercase tracking-[0.35em] text-slate-600 dark:text-slate-400">Inventory</p>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-950 dark:text-slate-100">Stock control</h1>
            <p className="mt-2 max-w-2xl text-sm text-slate-600 dark:text-slate-400">Monitor product availability and manage stock levels from a clean inventory workspace.</p>
          </div>
          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex h-12 items-center justify-center rounded-3xl bg-slate-950 px-5 text-sm font-semibold text-white transition hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-slate-200"
          >
            Add product
          </button>
        </div>
      </section>

      <section>
        <div className="rounded-[32px] border border-slate-300 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-950">
          <div className="mb-6 grid gap-4 md:grid-cols-[1fr_auto]">
            <div className="rounded-3xl border border-slate-300 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-900">
              <p className="text-sm text-slate-600 dark:text-slate-400">Total SKUs</p>
              <p className="mt-2 text-3xl font-semibold text-slate-950 dark:text-slate-100">{products.length}</p>
            </div>
            <div className="rounded-3xl border border-slate-300 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-900">
              <p className="text-sm text-slate-600 dark:text-slate-400">Low stock</p>
              <p className="mt-2 text-3xl font-semibold text-slate-950 dark:text-slate-100">{lowStockCount}</p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-300 text-left text-sm text-slate-700 dark:divide-slate-800 dark:text-slate-300">
              <thead className="bg-slate-50 text-slate-600 dark:bg-slate-900 dark:text-slate-400">
                <tr>
                  <th className="px-6 py-4">Product</th>
                  <th className="px-6 py-4">Category</th>
                  <th className="px-6 py-4">Price</th>
                  <th className="px-6 py-4">Stock</th>
                  <th className="px-6 py-4">Status</th>
                  <th className="px-6 py-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-300 dark:divide-slate-800">
                {products.map((product) => (
                  <tr key={product.id} className="hover:bg-slate-50 dark:hover:bg-slate-900">
                    <td className="px-6 py-5">
                      <div className="flex items-center gap-4">
                        <SmartImage
                          alt={product.name}
                          className="h-16 w-16 shrink-0 rounded-3xl"
                          imgClassName="h-full w-full object-cover"
                          src={product.imageUrl}
                        />
                        <div>
                          <p className="font-semibold text-slate-950 dark:text-slate-100">{product.name}</p>
                          <p className="text-sm text-slate-600 dark:text-slate-400">{product.brand}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-5">{product.category}</td>
                    <td className="px-6 py-5">{formatCurrency(product.price)}</td>
                    <td className="px-6 py-5">{product.stock}</td>
                    <td className="px-6 py-5">
                      <Badge variant={product.stock === 0 ? 'danger' : 'success'}>{inventoryStatus(product.stock)}</Badge>
                    </td>
                    <td className="px-6 py-5">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => openEditModal(product)}
                          className="rounded-full border border-slate-300 bg-slate-50 px-4 py-2 text-xs font-semibold uppercase tracking-[0.2em] text-slate-700 transition hover:border-slate-300 hover:bg-slate-200 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-slate-700 dark:hover:bg-slate-800"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => setProductToDelete({ id: product.id, name: product.name })}
                          className="inline-flex items-center gap-1.5 rounded-full border border-red-200 bg-red-50 px-4 py-2 text-xs font-semibold uppercase tracking-[0.2em] text-red-600 transition hover:border-red-300 hover:bg-red-100 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-400 dark:hover:border-red-800 dark:hover:bg-red-950/50"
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
        </div>
      </section>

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
            You are about to remove <span className="font-semibold text-slate-700 dark:text-slate-200">{productToDelete?.name}</span> from inventory. This action cannot be undone.
          </>
        }
        confirmLabel="Delete"
        cancelLabel="Keep product"
        variant="danger"
        onConfirm={confirmDelete}
        onCancel={() => setProductToDelete(null)}
      />
    </main>
  )
}
