import { Customer, ID } from '../../types/models'
import { api } from '../axios'
import { endpoints } from '../endpoints'
import { mapCustomer, mapCustomerPayload } from '../mappers'

export const CustomerService = {
  getAll: async (): Promise<Customer[]> => {
    const { data } = await api.get(endpoints.customers)
    return (data ?? []).map(mapCustomer)
  },
  getById: async (id: ID): Promise<Customer> => {
    const { data } = await api.get(endpoints.customerDetails(id))
    return mapCustomer(data)
  },
  create: async (payload: Partial<Customer> & { password?: string }): Promise<Customer> => {
    const { data } = await api.post(endpoints.customers, mapCustomerPayload(payload, payload.password))
    return mapCustomer(data)
  },
  update: async (id: ID, payload: Partial<Customer> & { password?: string }): Promise<Customer> => {
    const { data } = await api.put(endpoints.customerDetails(id), mapCustomerPayload(payload, payload.password))
    return mapCustomer(data)
  },
  delete: async (id: ID): Promise<void> => {
    await api.delete(endpoints.customerDetails(id))
  },
  search: async (query: string): Promise<Customer[]> => {
    const { data } = await api.get(endpoints.customers, { params: { q: query } })
    return (data ?? []).map(mapCustomer)
  },
}