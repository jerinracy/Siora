import { ID, Product } from '../../types/models'
import { api } from '../axios'
import { endpoints } from '../endpoints'
import { mapFavorite } from '../mappers'

export const FavoriteService = {
  getAll: async (): Promise<Product[]> => {
    const { data } = await api.get(endpoints.favorites)
    return (data ?? []).map(mapFavorite)
  },
  add: async (productId: ID): Promise<Product> => {
    const { data } = await api.post(endpoints.favoriteItem(productId))
    return mapFavorite(data)
  },
  addMany: async (productIds: ID[]): Promise<void> => {
    await Promise.all(
      productIds.map((productId) => api.post(endpoints.favoriteItem(productId))),
    )
  },
  remove: async (productId: ID): Promise<void> => {
    await api.delete(endpoints.favoriteItem(productId))
  },
}