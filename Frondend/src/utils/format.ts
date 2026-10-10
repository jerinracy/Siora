export const formatCurrency = (value: number, currency = 'BDT') => {
  if (currency === 'BDT') {
    return `৳ ${new Intl.NumberFormat('en-BD', {
      maximumFractionDigits: 0,
    }).format(value)}`
  }

  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  }).format(value)
}

export const formatDate = (value: string) =>
  new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date(value))

export const maskEmail = (email: string) => {
  const [local, domain] = email.split('@')
  if (!local || !domain) return email

  if (local.length <= 3) {
    return `${local[0] ?? ''}****@${domain}`
  }

  const visibleStart = local.slice(0, 3)
  const visibleEnd = local.length > 5 ? local.slice(-2) : ''
  return `${visibleStart}****${visibleEnd}@${domain}`
}

/** Compact "time ago" label for notification lists ("3 min ago", "2 d ago"). */
export const formatRelativeTime = (value: string) => {
  const timestamp = new Date(value).getTime()
  if (Number.isNaN(timestamp)) return ''

  const seconds = Math.round((Date.now() - timestamp) / 1000)

  if (seconds < 45) return 'Just now'
  if (seconds < 90) return '1 min ago'

  const minutes = Math.round(seconds / 60)
  if (minutes < 60) return `${minutes} min ago`

  const hours = Math.round(minutes / 60)
  if (hours < 24) return `${hours} hr ago`

  const days = Math.round(hours / 24)
  if (days < 7) return `${days} d ago`

  return formatDate(value)
}
