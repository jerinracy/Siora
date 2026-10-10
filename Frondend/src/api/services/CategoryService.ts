import { Category, ID } from '../../types/models'
import { api } from '../axios'
import { endpoints } from '../endpoints'
import { mapCategory, mapCategoryPayload } from '../mappers'

export const CategoryService = {
  getAll: async (): Promise<Category[]> => {
    const { data } = await api.get(endpoints.categories)
    return (data ?? []).map(mapCategory)
  },
  getById: async (id: ID): Promise<Category> => {
    const { data } = await api.get(endpoints.categoryDetails(id))
    return mapCategory(data)
  },
  create: async (payload: Partial<Category>): Promise<Category> => {
    const { data } = await api.post(endpoints.categories, mapCategoryPayload(payload))
    return mapCategory(data)
  },
  update: async (id: ID, payload: Partial<Category>): Promise<Category> => {
    const { data } = await api.put(endpoints.categoryDetails(id), mapCategoryPayload(payload))
    return mapCategory(data)
  },
  delete: async (id: ID): Promise<void> => {
    await api.delete(endpoints.categoryDetails(id))
  },
}

