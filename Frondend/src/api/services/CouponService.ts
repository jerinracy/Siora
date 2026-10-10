import { Coupon } from '../../components/admin/AddCouponModal'
import { ID } from '../../types/models'
import { api } from '../axios'
import { endpoints } from '../endpoints'
import { mapCoupon, mapCouponPayload } from '../mappers'

export const CouponService = {
  getAll: async (): Promise<Coupon[]> => {
    const { data } = await api.get(endpoints.coupons)
    return (data ?? []).map(mapCoupon)
  },
  create: async (payload: Omit<Coupon, 'id'>): Promise<Coupon> => {
    const { data } = await api.post(endpoints.coupons, mapCouponPayload(payload))
    return mapCoupon(data)
  },
}
