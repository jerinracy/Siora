const configuredBaseUrl = import.meta.env.VITE_API_BASE_URL

if (!configuredBaseUrl) {
  throw new Error('VITE_API_BASE_URL is not configured')
}

export function getApiBaseUrl(): string {
  return configuredBaseUrl.replace(/\/$/, '')
}

export function resolveMediaUrl(path?: string | null): string {
  if (!path) return ''
  if (/^(https?:|blob:|data:)/i.test(path)) return path

  // Demo artwork lives in the frontend's public directory, not on the API host.
  if (path.startsWith('/demo/')) return path

  const base = getApiBaseUrl().replace(/\/api$/, '')
  if (path.startsWith('/api/')) return `${base}${path}`
  if (path.startsWith('/')) return `${base}${path}`
  return `${base}/api/media/${path}`
}
