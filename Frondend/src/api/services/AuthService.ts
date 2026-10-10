import { api } from '../axios'
import { endpoints } from '../endpoints'
import { mapAuthResponse, mapUser } from '../mappers'
import { User } from '../../types/models'

export interface LoginPayload {
  email: string
  password: string
}

export interface RegisterPayload extends LoginPayload {
  firstName?: string
  lastName?: string
  name?: string
}

export interface AuthResponse {
  user: User
  accessToken: string
  refreshToken: string
}

export interface MessageResponse {
  message: string
}

export interface ResetPasswordPayload {
  token: string
  newPassword: string
}

function splitName(name?: string) {
  const names = (name ?? '').split(' ').filter(Boolean)
  const firstName = names[0] || ''
  const lastName = names.slice(1).join(' ') || firstName
  return {
    first_name: firstName,
    last_name: lastName,
  }
}

export const AuthService = {
  login: async (payload: LoginPayload): Promise<AuthResponse> => {
    const { data } = await api.post<{ access_token: string; refresh_token: string; token_type: string }>(
      endpoints.login,
      {
        email: payload.email.trim().toLowerCase(),
        password: payload.password,
      },
    )

    const me = await api.get(endpoints.me, {
      headers: {
        Authorization: `Bearer ${data.access_token}`,
      },
    })

    return mapAuthResponse({ ...data, user: me.data })
  },
  googleLogin: async (code: string): Promise<AuthResponse> => {
    const { data } = await api.post<{ access_token: string; refresh_token: string; token_type: string }>(
      endpoints.googleLogin,
      { code },
    )

    const me = await api.get(endpoints.me, {
      headers: {
        Authorization: `Bearer ${data.access_token}`,
      },
    })

    return mapAuthResponse({ ...data, user: me.data })
  },
  register: async (payload: RegisterPayload): Promise<MessageResponse> => {
    const fallbackName = payload.email.split('@')[0] || payload.email
    const { data } = await api.post<MessageResponse>(endpoints.register, {
      email: payload.email.trim().toLowerCase(),
      password: payload.password,
      first_name: payload.firstName || splitName(payload.name || fallbackName).first_name,
      last_name: payload.lastName || splitName(payload.name || fallbackName).last_name,
    })
    return data
  },
  verifyEmail: async (token: string): Promise<MessageResponse> => {
    const { data } = await api.post<MessageResponse>(endpoints.verifyEmail, { token })
    return data
  },
  resendVerification: async (email: string): Promise<MessageResponse> => {
    const { data } = await api.post<MessageResponse>(endpoints.resendVerification, {
      email: email.trim().toLowerCase(),
    })
    return data
  },
  forgotPassword: async (email: string): Promise<MessageResponse> => {
    const { data } = await api.post<MessageResponse>(endpoints.forgotPassword, {
      email: email.trim().toLowerCase(),
    })
    return data
  },
  resetPassword: async (payload: ResetPasswordPayload): Promise<MessageResponse> => {
    const { data } = await api.post<MessageResponse>(endpoints.resetPassword, {
      token: payload.token,
      new_password: payload.newPassword,
    })
    return data
  },
  registerAndLogin: async (payload: RegisterPayload): Promise<AuthResponse> => {
    await AuthService.register(payload)
    return AuthService.login({ email: payload.email, password: payload.password })
  },
  logout: async () => {
    const { data } = await api.post(endpoints.logout)
    return data
  },
  me: async () => {
    const { data } = await api.get(endpoints.me)
    return mapUser(data)
  },
}
