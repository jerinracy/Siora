export type MediaType = 'image' | 'video'

const IMAGE_MAX_BYTES = 10 * 1024 * 1024
const VIDEO_MAX_BYTES = 100 * 1024 * 1024

export function inferMediaType(source: string): MediaType {
  if (source.startsWith('data:video/')) return 'video'
  if (source.startsWith('data:image/')) return 'image'
  return /\.(mp4|webm|mov|ogg)(\?|$)/i.test(source) ? 'video' : 'image'
}

export function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as string)
    reader.onerror = () => reject(reader.error ?? new Error('Failed to read file'))
    reader.readAsDataURL(file)
  })
}

export function validateMediaFile(file: File, mediaType: MediaType): string | null {
  const isImage = file.type.startsWith('image/')
  const isVideo = file.type.startsWith('video/')

  if (mediaType === 'image' && !isImage) {
    return 'Please upload an image file (PNG, JPG, or WEBP).'
  }

  if (mediaType === 'video' && !isVideo) {
    return 'Please upload a video file (MP4 or WEBM).'
  }

  const maxBytes = mediaType === 'image' ? IMAGE_MAX_BYTES : VIDEO_MAX_BYTES
  if (file.size > maxBytes) {
    const maxMb = Math.round(maxBytes / (1024 * 1024))
    return `File is too large. Maximum size is ${maxMb}MB for ${mediaType}s.`
  }

  return null
}

export async function fileToPersistedMediaUrl(file: File, mediaType: MediaType): Promise<string> {
  const validationError = validateMediaFile(file, mediaType)
  if (validationError) {
    throw new Error(validationError)
  }

  return readFileAsDataUrl(file)
}
