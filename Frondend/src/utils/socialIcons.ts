export const socialPlatformOptions = [
  { value: 'facebook', label: 'Facebook' },
  { value: 'instagram', label: 'Instagram' },
] as const

export function getDefaultSocialIcon(platformOrIcon: string) {
  const normalized = platformOrIcon.toLowerCase().trim()
  if (normalized.includes('facebook')) return 'facebook'
  if (normalized.includes('instagram')) return 'instagram'
  return normalized || 'link'
}

export function resolveSocialIconKey(icon: string, platform?: string) {
  const candidates = [icon, platform]
    .filter((value): value is string => Boolean(value))
    .map((value) => value.toLowerCase().trim())

  for (const candidate of candidates) {
    if (candidate.includes('facebook')) return 'facebook'
    if (candidate.includes('instagram')) return 'instagram'
    if (candidate === 'facebook' || candidate === 'instagram') return candidate
  }

  return candidates[0] ?? 'link'
}
