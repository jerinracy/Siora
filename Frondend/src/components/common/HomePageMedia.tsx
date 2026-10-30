import { inferMediaType } from '../../utils/mediaUpload'
import { SmartImage } from '../ui/SmartImage'

interface HomePageMediaProps {
  src: string
  alt: string
  className?: string
  videoClassName?: string
  autoPlay?: boolean
  loop?: boolean
  muted?: boolean
  controls?: boolean
  eager?: boolean
}

export function HomePageMedia({
  src,
  alt,
  className = '',
  videoClassName,
  autoPlay = false,
  loop = false,
  muted = true,
  controls = false,
  eager = false,
}: HomePageMediaProps) {
  if (!src) {
    return null
  }

  if (inferMediaType(src) === 'video') {
    return (
      <video
        src={src}
        className={videoClassName ?? className}
        autoPlay={autoPlay}
        loop={loop}
        muted={muted}
        controls={controls}
        playsInline
      />
    )
  }

  return (
    <SmartImage
      alt={alt}
      className={className}
      eager={eager}
      imgClassName="h-full w-full object-cover"
      src={src}
    />
  )
}
