import { User } from '../types/models'

type AuthRole = User['role'] | string

const ADMIN_ROLES = ['admin', 'super_admin', 'superadmin']
const SUPERADMIN_ROLES = ['superadmin', 'super_admin']

interface AccessTokenPayload {
  role?: string
}

function normalizeRole(role?: AuthRole | null) {
  return role?.trim().toLowerCase().replace(/\s+/g, '_') ?? null
}

export function isSuperAdminRole(role?: AuthRole | null) {
  const normalized = normalizeRole(role)
  return Boolean(normalized && SUPERADMIN_ROLES.includes(normalized))
}

export function isAdminRole(role?: AuthRole | null) {
  const normalized = normalizeRole(role)
  return Boolean(normalized && ADMIN_ROLES.includes(normalized))
}

function decodeBase64Url(value: string) {
  const base64 = value.replace(/-/g, '+').replace(/_/g, '/')
  const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=')
  return atob(padded)
}

export function getAccessTokenRole(token: string | null) {
  if (!token) return null

  try {
    const [, payload] = token.split('.')
    if (!payload) return null
    const decoded = JSON.parse(decodeBase64Url(payload)) as AccessTokenPayload
    return decoded.role ?? null
  } catch {
    return null
  }
}
