const configuredBaseUrl: string =
  (typeof import.meta !== 'undefined' && import.meta.env?.VITE_API_BASE_URL) ||
  (typeof globalThis !== 'undefined' && (globalThis as unknown as { process?: { env?: Record<string, string | undefined> } }).process?.env?.VITE_API_BASE_URL) ||
  'http://localhost:8000/api'

export function getApiBaseUrl(): string {
  return configuredBaseUrl.replace(/\/$/, '')
}

export function resolveMediaUrl(path?: string | null): string {
  if (!path) return ''
  if (/^(blob:|data:)/i.test(path)) return path

  let cleanPath = path.trim()
  const mediaIndex = cleanPath.indexOf('/media/')
  if (mediaIndex !== -1 && /^(https?:|\/\/)/i.test(cleanPath)) {
    cleanPath = cleanPath.slice(mediaIndex)
  } else if (/^(https?:|\/\/)/i.test(cleanPath)) {
    return cleanPath
  }

  const base = getApiBaseUrl().replace(/\/api$/, '')
  if (cleanPath.startsWith('/api/')) return `${base}${cleanPath}`
  if (cleanPath.startsWith('/')) return `${base}${cleanPath}`
  return `${base}/media/${cleanPath}`
}
