import { ID, Order } from '../../types/models'
import { api } from '../axios'
import { endpoints } from '../endpoints'
import { mapOrder, toBackendStatus } from '../mappers'

export const OrderService = {
  getAll: async (params?: Record<string, unknown>): Promise<Order[]> => {
    const { data } = await api.get(endpoints.orders, { params })
    return (data ?? []).map(mapOrder)
  },
  getById: async (id: ID): Promise<Order> => {
    const { data } = await api.get(endpoints.orderDetails(id))
    return mapOrder(data)
  },
  create: async (payload: any): Promise<Order> => {
    const { data } = await api.post(endpoints.orders, payload)
    return mapOrder(data)
  },
  update: async (id: ID, payload: any): Promise<Order> => {
    const { data } = await api.put(endpoints.orderDetails(id), payload)
    return mapOrder(data)
  },
  delete: async (id: ID): Promise<void> => {
    await api.delete(endpoints.orderDetails(id))
  },
  search: async (query: string): Promise<Order[]> => {
    const { data } = await api.get(endpoints.orders, { params: { q: query } })
    return (data ?? []).map(mapOrder)
  },
  /**
   * The signed-in customer's own orders, newest first. Scoped by the backend to
   * the bearer token's user, so it can never return another customer's orders.
   */
  getMyOrders: async (): Promise<Order[]> => {
    const { data } = await api.get(endpoints.accountOrders)
    return (data ?? []).map(mapOrder)
  },
  getMyOrder: async (id: ID): Promise<Order> => {
    const { data } = await api.get(endpoints.accountOrderDetails(id))
    return mapOrder(data)
  },
  /**
   * Withdraws an order while it is still pending. The backend refuses with 409
   * once the status has moved on, and the order is left untouched.
   */
  cancelMyOrder: async (id: ID): Promise<Order> => {
    const { data } = await api.post(endpoints.cancelAccountOrder(id))
    return mapOrder(data)
  },
  updateStatus: async (id: ID, status: Order['status']): Promise<Order> => {
    const { data } = await api.patch(endpoints.updateOrderStatus(id), {
      status: toBackendStatus(status),
    })
    return mapOrder(data)
  },
  updatePayment: async (
    id: ID,
    payload: { paymentStatus: string; paymentMethod?: string; paymentTransactionId?: string },
  ): Promise<Order> => {
    const { data } = await api.patch(endpoints.updateOrderPayment(id), {
      payment_status: payload.paymentStatus,
      payment_method: payload.paymentMethod?.trim() || null,
      payment_transaction_id: payload.paymentTransactionId?.trim() || null,
    })
    return mapOrder(data)
  },
}