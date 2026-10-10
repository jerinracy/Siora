import { DeliveryCharges } from '../../types/models'
import { api } from '../axios'
import { endpoints } from '../endpoints'
import { mapDeliveryCharges, mapDeliveryChargesPayload } from '../mappers'

export const DeliveryChargeService = {
  /** Public quote used by checkout; the admin dashboard owns these amounts. */
  get: async (): Promise<DeliveryCharges> => {
    const { data } = await api.get(endpoints.deliveryCharges)
    return mapDeliveryCharges(data)
  },
  getForAdmin: async (): Promise<DeliveryCharges> => {
    const { data } = await api.get(endpoints.adminDeliveryCharges)
    return mapDeliveryCharges(data)
  },
  update: async (payload: {
    insideDhakaCharge: number
    outsideDhakaCharge: number
    freeShippingMinSubtotal?: number
  }): Promise<DeliveryCharges> => {
    const { data } = await api.put(
      endpoints.adminDeliveryCharges,
      mapDeliveryChargesPayload(payload),
    )
    return mapDeliveryCharges(data)
  },
}