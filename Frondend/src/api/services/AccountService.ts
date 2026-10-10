import { api } from '../axios'
import { endpoints } from '../endpoints'
import { mapAccountPayload, mapAccountProfile, mapPasswordPayload } from '../mappers'

export interface AccountProfile {
  name: string
  email: string
  phone?: string
}

export const AccountService = {
  get: async (): Promise<AccountProfile> => {
    const { data } = await api.get(endpoints.account)
    return mapAccountProfile(data)
  },
  update: async (payload: Partial<AccountProfile>): Promise<AccountProfile> => {
    const { data } = await api.put(endpoints.account, mapAccountPayload(payload))
    return mapAccountProfile(data)
  },
  updatePassword: async (payload: { currentPassword: string; newPassword: string }) => {
    const { data } = await api.put(endpoints.settingsPassword, mapPasswordPayload(payload))
    return data
  },
}
