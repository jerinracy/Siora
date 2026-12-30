import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios'
import { ACCESS_TOKEN_KEY, CART_SESSION_KEY, REFRESH_TOKEN_KEY } from '../constants/storage'
import { getApiBaseUrl } from './utils/mediaUrl'
import { endpoints } from './endpoints'
import { getAccessTokenRole, isAdminRole } from '../utils/auth'
import { demoAdapter, isDemoSession } from './demo'

const baseURL = getApiBaseUrl()

function normalizeApiPath(url?: string) {
  if (!url) return '/'

  try {
    if (/^https?:\/\//i.test(url)) {
      const path = new URL(url).pathname
      return path.startsWith('/api/') ? path.slice(4) : path
    }
  } catch {
    return '/'
  }

  const path = url.split('?')[0] || '/'
  return path.startsWith('/') ? path : `/${path}`
}

function isAdminApiRequest(config: InternalAxiosRequestConfig) {
  const method = (config.method ?? 'get').toLowerCase()
  const path = normalizeApiPath(config.url)

  if (path.startsWith('/admin/')) return true
  if (path.startsWith('/v1/admin/')) return true
  if (path.startsWith('/superadmin/')) return true
  if (path.startsWith('/customers')) return true
  if (path.startsWith('/orders')) return true
  if (path.startsWith('/coupons')) return true
  if (path.startsWith('/media/upload')) return true
  if (path === '/homepage' && method !== 'get') return true
  if (/^\/(?:brands|categories)(?:\/[^/]+)?$/.test(path) && method !== 'get') return true
  if (/^\/products(?:\/[^/]+)?$/.test(path) && method !== 'get') return true

  return false
}

function redirectHomeFromAdmin() {
  if (window.location.pathname.startsWith('/admin')) {
    window.location.replace('/')
  }
}

/**
 * Random id for the anonymous cart session key.
 *
 * `crypto.randomUUID()` is only exposed in a secure context (HTTPS or
 * localhost). When the storefront is served over plain HTTP on a LAN address
 * such as http://192.168.x.x:8080 the page is NOT a secure context, so
 * `crypto.randomUUID` is `undefined` and calling it threw a TypeError inside
 * the request interceptor - before axios sent anything. Every API call failed
 * identically and no request ever reached the server.
 *
 * `crypto.getRandomValues` is available in insecure contexts, so prefer it and
 * only fall back further if the Web Crypto API is missing entirely.
 */
function randomSessionId(): string {
  const webCrypto = globalThis.crypto

  if (typeof webCrypto?.randomUUID === 'function') {
    return webCrypto.randomUUID()
  }

  if (typeof webCrypto?.getRandomValues === 'function') {
    const bytes = webCrypto.getRandomValues(new Uint8Array(16))
    bytes[6] = (bytes[6] & 0x0f) | 0x40
    bytes[8] = (bytes[8] & 0x3f) | 0x80
    const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
  }

  return `${Date.now().toString(16)}-${Math.random().toString(16).slice(2, 10)}`
}

function getOrCreateCartSession(): string {
  let session = localStorage.getItem(CART_SESSION_KEY)
  if (!session) {
    session = randomSessionId()
    localStorage.setItem(CART_SESSION_KEY, session)
  }
  return session
}

export const api = axios.create({
  baseURL,
  // Repeat array params as `key=a&key=b` (FastAPI's Query(list) style) instead of
  // axios's default `key[]=a&key[]=b`, which the backend would ignore.
  paramsSerializer: {
    indexes: null,
  },
})

// Demo sessions are fully local: every API call is answered by the fixture
// adapter, so even writes can never reach the configured production API.
api.defaults.adapter = async (config) => {
  if (isDemoSession()) return demoAdapter(config)
  return axios.getAdapter(axios.defaults.adapter)(config)
}

api.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  const token = localStorage.getItem(ACCESS_TOKEN_KEY)

  if (isAdminApiRequest(config) && !isAdminRole(getAccessTokenRole(token))) {
    redirectHomeFromAdmin()
    return Promise.reject(new AxiosError('Admin authentication required', 'ERR_ADMIN_AUTH_REQUIRED', config))
  }

  if (token && !config.headers.Authorization) {
    config.headers.Authorization = `Bearer ${token}`
  }

  if (config.data instanceof FormData) {
    if (typeof config.headers.delete === 'function') {
      config.headers.delete('Content-Type')
      config.headers.delete('content-type')
    } else if (config.headers) {
      delete config.headers['Content-Type']
      delete config.headers['content-type']
    }
  }

  config.headers['X-Cart-Session'] = getOrCreateCartSession()

  return config
})

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const status = error.response?.status

    if (status === 401) {
      const refreshToken = localStorage.getItem(REFRESH_TOKEN_KEY)

      if (refreshToken) {
        try {
          const { data: refreshData } = await axios.post(`${baseURL}${endpoints.refresh}`, {
            refresh_token: refreshToken,
          })
          localStorage.setItem(ACCESS_TOKEN_KEY, refreshData.access_token)
          if (error.config) {
            error.config.headers.Authorization = `Bearer ${refreshData.access_token}`
            return api.request(error.config)
          }
        } catch {
          localStorage.removeItem(ACCESS_TOKEN_KEY)
          localStorage.removeItem(REFRESH_TOKEN_KEY)
        }
      }
    }

    if (status === 403) {
      console.warn('Forbidden request. Verify current user permissions.')
      redirectHomeFromAdmin()
    }

    return Promise.reject(error)
  },
)
