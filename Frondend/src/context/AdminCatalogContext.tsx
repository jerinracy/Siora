import { createContext, useCallback, useContext, useMemo, type PropsWithChildren } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ProductService } from '../api/services/ProductService'
import type { ID, Product } from '../types/models'

interface AdminCatalogContextValue {
  products: Product[]
  isLoading: boolean
  isError: boolean
  addProduct: (product: Product) => Promise<Product>
  updateProduct: (product: Product) => Promise<Product>
  removeProduct: (id: ID) => Promise<void>
  refetch: () => Promise<void>
}

const AdminCatalogContext = createContext<AdminCatalogContextValue | null>(null)

export function AdminCatalogProvider({ children }: PropsWithChildren) {
  const queryClient = useQueryClient()
  const productsQuery = useQuery({
    queryKey: ['admin', 'products'],
    queryFn: () => ProductService.getAll({ admin: true }),
  })

  const invalidate = useCallback(async () => {
    await queryClient.invalidateQueries({ queryKey: ['admin', 'products'] })
    await queryClient.invalidateQueries({ queryKey: ['products'] })
  }, [queryClient])

  const createMutation = useMutation({
    mutationFn: (product: Product) => ProductService.create(product),
    onSuccess: invalidate,
  })

  const updateMutation = useMutation({
    mutationFn: (product: Product) => ProductService.update(product.id, product),
    onSuccess: invalidate,
  })

  const deleteMutation = useMutation({
    mutationFn: (id: ID) => ProductService.delete(id),
    onSuccess: invalidate,
  })

  const value = useMemo<AdminCatalogContextValue>(
    () => ({
      products: productsQuery.data ?? [],
      isLoading: productsQuery.isLoading,
      isError: productsQuery.isError,
      addProduct: (product) => createMutation.mutateAsync(product),
      updateProduct: (product) => updateMutation.mutateAsync(product),
      removeProduct: async (id) => {
        await deleteMutation.mutateAsync(id)
      },
      refetch: async () => {
        await productsQuery.refetch()
      },
    }),
    [createMutation, deleteMutation, productsQuery, updateMutation],
  )

  return <AdminCatalogContext.Provider value={value}>{children}</AdminCatalogContext.Provider>
}

export function useAdminCatalog() {
  const context = useContext(AdminCatalogContext)
  if (!context) {
    throw new Error('useAdminCatalog must be used within AdminCatalogProvider')
  }
  return context
}
