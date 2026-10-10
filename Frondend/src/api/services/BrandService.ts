import { ID, Brand } from '../../types/models'
import { api } from '../axios'
import { endpoints } from '../endpoints'
import { mapBrand, mapBrandPayload } from '../mappers'

export const BrandService = {
  getAll: async (): Promise<Brand[]> => {
    const { data } = await api.get(endpoints.brands)
    return (data ?? []).map(mapBrand)
  },
  getById: async (id: ID): Promise<Brand> => {
    const { data } = await api.get(endpoints.brandDetails(id))
    return mapBrand(data)
  },
  create: async (payload: Partial<Brand>): Promise<Brand> => {
    const { data } = await api.post(endpoints.brands, mapBrandPayload(payload))
    return mapBrand(data)
  },
  update: async (id: ID, payload: Partial<Brand>): Promise<Brand> => {
    const { data } = await api.put(endpoints.brandDetails(id), mapBrandPayload(payload))
    return mapBrand(data)
  },
  delete: async (id: ID): Promise<void> => {
    await api.delete(endpoints.brandDetails(id))
  },
}
