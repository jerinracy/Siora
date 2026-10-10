import { ID, Product, Collection } from '../../types/models'
import type { ProductFilterOptions } from '../../utils/productFilters'
import { api } from '../axios'
import { endpoints } from '../endpoints'
import { mapCollection, mapCollectionPayload, mapProduct } from '../mappers'

export const ProductFilterService = {
  getOptions: async (params: Record<string, string | string[]> = {}): Promise<ProductFilterOptions> => {
    const { data } = await api.get(endpoints.productFilterOptions, { params })
    return {
      genders: data?.genders ?? [],
      brands: data?.brands ?? [],
      collections: data?.collections ?? [],
      categories: data?.categories ?? [],
    }
  },
}

export const CollectionService = {
  getAll: async (options?: { includeInactive?: boolean }): Promise<Collection[]> => {
    const { data } = await api.get(endpoints.collections, {
      params: { include_inactive: options?.includeInactive ?? true },
    })
    return (data ?? []).map(mapCollection)
  },
  create: async (payload: Partial<Collection>): Promise<Collection> => {
    const { data } = await api.post(endpoints.collections, mapCollectionPayload(payload))
    return mapCollection(data)
  },
  update: async (id: ID, payload: Partial<Collection>): Promise<Collection> => {
    const { data } = await api.put(endpoints.collectionDetails(id), mapCollectionPayload(payload))
    return mapCollection(data)
  },
  delete: async (id: ID): Promise<void> => {
    await api.delete(endpoints.collectionDetails(id))
  },
  getProducts: async (id: ID): Promise<Product[]> => {
    const { data } = await api.get(endpoints.collectionProducts(id))
    return (data ?? []).map(mapProduct)
  },
  setProducts: async (id: ID, productIds: ID[]): Promise<Collection> => {
    const { data } = await api.post(endpoints.collectionProducts(id), productIds)
    return mapCollection(data)
  },
}
