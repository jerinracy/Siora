import { ID, ProductVariant } from '../../types/models'
import { api } from '../axios'
import { endpoints } from '../endpoints'
import { mapProductVariant, mapProductVariantPayload } from '../mappers'

export const VariantService = {
  getAll: async (productId?: ID): Promise<ProductVariant[]> => {
    const { data } = await api.get(endpoints.variants, {
      params: productId ? { product_id: productId } : undefined,
    })
    return (data ?? []).map(mapProductVariant)
  },

  getByProduct: async (productId: ID): Promise<ProductVariant[]> => {
    const { data } = await api.get(endpoints.productVariants(productId))
    return (data ?? []).map(mapProductVariant)
  },

  getById: async (variantId: ID): Promise<ProductVariant> => {
    const { data } = await api.get(endpoints.variantDetails(variantId))
    return mapProductVariant(data)
  },

  create: async (
    productId: ID,
    variant: Partial<ProductVariant>,
  ): Promise<ProductVariant> => {
    const { data } = await api.post(
      endpoints.productVariants(productId),
      mapProductVariantPayload(variant),
    )
    return mapProductVariant(data)
  },

  update: async (
    variantId: ID,
    variant: Partial<ProductVariant>,
  ): Promise<ProductVariant> => {
    const { data } = await api.put(
      endpoints.variantDetails(variantId),
      mapProductVariantPayload(variant),
    )
    return mapProductVariant(data)
  },

  delete: async (variantId: ID): Promise<void> => {
    await api.delete(endpoints.variantDetails(variantId))
  },
}

