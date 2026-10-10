import { ID, SavedAddress, SavedAddressInput } from '../../types/models'
import { api } from '../axios'
import { endpoints } from '../endpoints'
import { mapSavedAddress, mapSavedAddressPayload } from '../mappers'

export const AddressService = {
  getAll: async (): Promise<SavedAddress[]> => {
    const { data } = await api.get(endpoints.addresses)
    return (data ?? []).map(mapSavedAddress)
  },
  create: async (payload: SavedAddressInput): Promise<SavedAddress> => {
    const { data } = await api.post(
      endpoints.addresses,
      mapSavedAddressPayload(payload),
    )
    return mapSavedAddress(data)
  },
  update: async (id: ID, payload: SavedAddressInput): Promise<SavedAddress> => {
    const { data } = await api.patch(
      endpoints.addressDetails(id),
      mapSavedAddressPayload(payload),
    )
    return mapSavedAddress(data)
  },
  setDefault: async (id: ID): Promise<SavedAddress> => {
    const { data } = await api.patch(endpoints.addressDefault(id))
    return mapSavedAddress(data)
  },
  delete: async (id: ID): Promise<void> => {
    await api.delete(endpoints.addressDetails(id))
  },
}