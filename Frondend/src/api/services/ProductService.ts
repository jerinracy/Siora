import { Product } from '../../types/models'
import { api } from '../axios'
import { endpoints } from '../endpoints'
import { mapProduct, mapProductPayload } from '../mappers'

type BrandReference = { id: number; name?: string }
type CategoryReference = { id: number; name?: string }

async function resolveBrandId(brandName: string | undefined): Promise<number | null> {
  if (!brandName) return null
  const { data: brands } = await api.get<BrandReference[]>(endpoints.brands)
  const found = (brands ?? []).find(
    (brand) => (brand.name ?? '').toLowerCase() === brandName.toLowerCase(),
  )
  if (found) return found.id
  const { data: created } = await api.post<BrandReference>(endpoints.brands, { name: brandName })
  return created.id
}

async function resolveCategoryId(categoryName: string | undefined): Promise<number | null> {
  if (!categoryName) return null
  const { data: categories } = await api.get<CategoryReference[]>(endpoints.categories)
  const found = (categories ?? []).find(
    (category) => (category.name ?? '').toLowerCase() === categoryName.toLowerCase(),
  )
  if (found) return found.id
  const { data: created } = await api.post<CategoryReference>(endpoints.categories, { name: categoryName })
  return created.id
}

export const ProductService = {
  getAll: async (params?: Record<string, unknown>): Promise<Product[]> => {
    const { data } = await api.get(endpoints.products, { params })
    return (data ?? []).map(mapProduct)
  },
  getById: async (id: string | number): Promise<Product> => {
    const { data } = await api.get(endpoints.productDetails(id))
    return mapProduct(data)
  },
  create: async (product: Product): Promise<Product> => {
    const [brand_id, category_id] = await Promise.all([
      product.brandId !== undefined ? Promise.resolve(product.brandId) : resolveBrandId(product.brand),
      product.categoryId !== undefined
        ? Promise.resolve(product.categoryId)
        : resolveCategoryId(product.category),
    ])
    const { data } = await api.post(endpoints.createProduct, {
      ...mapProductPayload(product),
      brand_id,
      category_id,
    })
    return mapProduct(data)
  },
  update: async (id: string | number, product: Product): Promise<Product> => {
    const [brand_id, category_id] = await Promise.all([
      product.brandId !== undefined ? Promise.resolve(product.brandId) : resolveBrandId(product.brand),
      product.categoryId !== undefined
        ? Promise.resolve(product.categoryId)
        : resolveCategoryId(product.category),
    ])
    const { data } = await api.put(endpoints.updateProduct(id), {
      ...mapProductPayload(product),
      brand_id,
      category_id,
    })
    return mapProduct(data)
  },
  delete: async (id: string | number): Promise<void> => {
    await api.delete(endpoints.deleteProduct(id))
  },
  search: async (query: string, limit = 100): Promise<Product[]> => {
    const { data } = await api.get(endpoints.products, { params: { q: query, limit } })
    return (data ?? []).map(mapProduct)
  },
}