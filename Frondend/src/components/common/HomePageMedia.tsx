import { inferMediaType } from '../../utils/mediaUpload'

interface HomePageMediaProps {
  src: string
  alt: string
  className?: string
  videoClassName?: string
  autoPlay?: boolean
  loop?: boolean
  muted?: boolean
  controls?: boolean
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

  return <img alt={alt} className={className} src={src} />
}
