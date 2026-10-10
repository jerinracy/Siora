import { ID } from '../../types/models'
import { api } from '../axios'
import { endpoints } from '../endpoints'
import { AdminAccount, mapAdminAccount } from '../mappers'

export interface AdminAccountPayload {
  first_name?: string
  last_name?: string
  email?: string
  password?: string
  phone?: string | null
  is_active?: boolean
}

export const AdminUserService = {
  getAll: async (): Promise<AdminAccount[]> => {
    const { data } = await api.get(endpoints.superadminAdmins)
    return (data ?? []).map(mapAdminAccount)
  },
  getById: async (id: ID): Promise<AdminAccount> => {
    const { data } = await api.get(endpoints.superadminAdminDetails(id))
    return mapAdminAccount(data)
  },
  create: async (payload: AdminAccountPayload): Promise<AdminAccount> => {
    const { data } = await api.post(endpoints.superadminAdmins, payload)
    return mapAdminAccount(data)
  },
  update: async (id: ID, payload: AdminAccountPayload): Promise<AdminAccount> => {
    const { data } = await api.patch(endpoints.superadminAdminDetails(id), payload)
    return mapAdminAccount(data)
  },
  delete: async (id: ID): Promise<void> => {
    await api.delete(endpoints.superadminAdminDetails(id))
  },
}
