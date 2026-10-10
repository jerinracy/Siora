import { Link2, type LucideIcon } from 'lucide-react'
import type { ReactElement } from 'react'
import { resolveSocialIconKey } from '../../utils/socialIcons'

function FacebookIcon({ className, size = 20 }: { className?: string; size?: number }) {
  return (
    <svg
      aria-hidden
      className={className}
      fill="currentColor"
      height={size}
      viewBox="0 0 24 24"
      width={size}
      xmlns="http://www.w3.org/2000/svg"
    >
      <path d="M24 12.073C24 5.405 18.627 0 12 0S0 5.405 0 12.073C0 18.1 4.388 23.094 10.125 24v-8.437H7.078v-3.49h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.49h-2.796V24C19.612 23.094 24 18.1 24 12.073z" />
    </svg>
  )
}

function InstagramIcon({ className, size = 20 }: { className?: string; size?: number }) {
  return (
    <svg
      aria-hidden
      className={className}
      fill="currentColor"
      height={size}
      viewBox="0 0 24 24"
      width={size}
      xmlns="http://www.w3.org/2000/svg"
    >
      <path d="M12 2.163c3.204 0 3.584.012 4.85.07 1.17.054 1.805.249 2.227.415.562.217.96.477 1.382.896.419.42.679.819.896 1.381.164.422.36 1.057.413 2.227.048 1.266.06 1.646.06 4.852s-.012 3.584-.06 4.852c-.054 1.17-.249 1.805-.413 2.227a3.816 3.816 0 0 1-.896 1.381 3.816 3.816 0 0 1-1.381.896c-.422.164-1.057.36-2.227.413-1.266.048-1.646.06-4.852.06s-3.584-.012-4.852-.06c-1.17-.054-1.805-.249-2.227-.413a3.816 3.816 0 0 1-1.381-.896 3.816 3.816 0 0 1-.896-1.381c-.164-.422-.36-1.057-.413-2.227-.048-1.266-.06-1.646-.06-4.852s.012-3.584.06-4.852c.054-1.17.249-1.805.413-2.227.217-.562.477-.96.896-1.381.42-.419.819-.679 1.381-.896.422-.164 1.057-.36 2.227-.413C8.416 2.175 8.796 2.163 12 2.163zm0-2.163C8.741 0 8.332.014 7.052.072 5.775.13 4.905.333 4.14.63a6.876 6.876 0 0 0-2.487 1.62A6.876 6.876 0 0 0 .033 4.737C-.265 5.502-.468 6.372-.526 7.649-.584 8.929-.598 9.338-.598 12.597s.014 3.668.072 4.948c.058 1.277.261 2.147.558 2.912a6.876 6.876 0 0 0 1.62 2.487 6.876 6.876 0 0 0 2.487 1.62c.765.297 1.635.5 2.912.558 1.28.058 1.689.072 4.948.072s3.668-.014 4.948-.072c1.277-.058 2.147-.261 2.912-.558a6.876 6.876 0 0 0 2.487-1.62 6.876 6.876 0 0 0 1.62-2.487c.297-.765.5-1.635.558-2.912.058-1.28.072-1.689.072-4.948s-.014-3.668-.072-4.948c-.058-1.277-.261-2.147-.558-2.912a6.876 6.876 0 0 0-1.62-2.487A6.876 6.876 0 0 0 19.86.63c-.765-.297-1.635-.5-2.912-.558C15.668.014 15.259 0 12 0zm0 5.838a6.162 6.162 0 1 0 0 12.324 6.162 6.162 0 0 0 0-12.324zM12 16a4 4 0 1 1 0-8 4 4 0 0 1 0 8zm6.406-11.845a1.44 1.44 0 1 0 0 2.881 1.44 1.44 0 0 0 0-2.881z" />
    </svg>
  )
}

type SocialSvgIcon = ({ className, size }: { className?: string; size?: number }) => ReactElement

const socialIconMap: Record<string, SocialSvgIcon> = {
  facebook: FacebookIcon,
  instagram: InstagramIcon,
}

interface SocialIconProps {
  icon: string
  platform?: string
  className?: string
  size?: number
}

export function SocialIcon({ icon, platform, className, size = 20 }: SocialIconProps) {
  const key = resolveSocialIconKey(icon, platform)
  const Icon = socialIconMap[key]

  if (Icon) {
    return <Icon className={className} size={size} />
  }

  const FallbackIcon = Link2 as LucideIcon
  return <FallbackIcon aria-hidden className={className} size={size} />
}

export { getDefaultSocialIcon, socialPlatformOptions } from '../../utils/socialIcons'
