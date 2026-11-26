import { useId, useState } from 'react'
import { ImageIcon, Upload, Video } from 'lucide-react'
import { MediaService } from '../../api/services/MediaService'
import { resolveMediaUrl } from '../../api/utils/mediaUrl'
import { inferMediaType, validateMediaFile, type MediaType } from '../../utils/mediaUpload'
import { SmartImage } from '../ui/SmartImage'

const labelClass = 'mb-2 block text-xs font-semibold uppercase tracking-[0.2em] text-slate-600 dark:text-slate-400'

interface MediaUploadFieldProps {
  label: string
  value: string
  onChange: (nextValue: string) => void
  description?: string
  folder?: string
  allowVideo?: boolean
}

export function MediaUploadField({
  label,
  value,
  onChange,
  description,
  folder = 'homepage',
  allowVideo = true,
}: MediaUploadFieldProps) {
  const inputId = useId()
  const [mediaType, setMediaType] = useState<MediaType>(
    allowVideo && value ? inferMediaType(value) : 'image'
  )
  const [error, setError] = useState<string | null>(null)
  const [isUploading, setIsUploading] = useState(false)

  const handleFileChange = async (files: FileList | null) => {
    const file = files?.[0]
    if (!file) return

    const validationError = validateMediaFile(file, mediaType)
    if (validationError) {
      setError(validationError)
      return
    }

    setIsUploading(true)
    setError(null)

    try {
      const uploadedUrl = await MediaService.upload(file, folder)
      onChange(uploadedUrl)
    } catch (uploadError: unknown) {
      const responseDetail = (uploadError as { response?: { data?: { detail?: unknown } } })?.response?.data?.detail
      const message =
        typeof responseDetail === 'string'
          ? responseDetail
          : Array.isArray(responseDetail) && responseDetail.length > 0
            ? responseDetail
                .map((detail) => {
                  if (typeof detail === 'object' && detail !== null && 'msg' in detail) {
                    const detailMessage = (detail as { msg?: unknown }).msg
                    return typeof detailMessage === 'string' ? detailMessage : JSON.stringify(detail)
                  }
                  return JSON.stringify(detail) ?? String(detail)
                })
                .join(', ')
            : uploadError instanceof Error
              ? uploadError.message
              : 'Upload failed. Please try again.'
      setError(message)
    } finally {
      setIsUploading(false)
    }
  }

  const previewType = value ? inferMediaType(value) : mediaType
  const resolvedUrl = resolveMediaUrl(value)

  return (
    <div>
      <span className={labelClass}>{label}</span>
      {description ? <p className="mb-3 text-xs text-slate-600 dark:text-slate-400">{description}</p> : null}

      <div className="mb-4 inline-flex rounded-2xl border border-slate-300 bg-slate-50 p-1 dark:border-slate-800 dark:bg-slate-900">
        <button
          type="button"
          onClick={() => setMediaType('image')}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium transition ${
            mediaType === 'image'
              ? 'bg-white text-slate-950 shadow-sm dark:bg-slate-800 dark:text-slate-100'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          <ImageIcon size={16} />
          Image
        </button>
        {allowVideo ? (
          <button
            type="button"
            onClick={() => setMediaType('video')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium transition ${
              mediaType === 'video'
                ? 'bg-white text-slate-950 shadow-sm dark:bg-slate-800 dark:text-slate-100'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <Video size={16} />
            Video
          </button>
        ) : null}
      </div>

      <label
        htmlFor={inputId}
        className="flex cursor-pointer flex-col items-center justify-center rounded-[28px] border border-dashed border-slate-300 bg-slate-50 px-6 py-8 text-center transition hover:border-slate-400 hover:bg-slate-200 dark:border-slate-700 dark:bg-slate-900 dark:hover:border-slate-600 dark:hover:bg-slate-800"
      >
        <input
          id={inputId}
          type="file"
          accept={mediaType === 'image' ? 'image/*' : 'video/*'}
          className="hidden"
          disabled={isUploading}
          onChange={(event) => {
            void handleFileChange(event.target.files)
            event.target.value = ''
          }}
        />
        <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-3xl bg-white text-slate-600 dark:bg-slate-950 dark:text-slate-400">
          <Upload size={22} />
        </div>
        <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
          {isUploading ? 'Uploading...' : `Upload ${mediaType === 'image' ? 'image' : 'video'}`}
        </p>
        <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
          {mediaType === 'image'
            ? 'PNG, JPG, or WEBP up to 10MB'
            : 'MP4 or WEBM up to 100MB'}
        </p>
      </label>

      {error ? <p className="mt-2 text-sm text-red-600 dark:text-red-400">{error}</p> : null}

      {value ? (
        <div className="mt-4 overflow-hidden rounded-2xl border border-slate-300 dark:border-slate-800">
          {previewType === 'video' ? (
            <video src={resolvedUrl} className="h-40 w-full object-cover" muted controls playsInline />
          ) : (
            <SmartImage
              alt={`${label} preview`}
              className="h-40 w-full"
              imgClassName="h-full w-full object-cover"
              src={resolvedUrl}
            />
          )}
          <div className="flex items-center justify-between gap-3 border-t border-slate-300 px-4 py-3 dark:border-slate-800">
            <p className="truncate text-xs text-slate-600 dark:text-slate-400">
              {previewType === 'video' ? 'Video uploaded' : 'Image uploaded'}
            </p>
            <button
              type="button"
              onClick={() => onChange('')}
              className="text-xs font-semibold uppercase tracking-[0.18em] text-red-600 transition hover:text-red-700 dark:text-red-400"
            >
              Remove
            </button>
          </div>
        </div>
      ) : null}
    </div>
  )
}

export function SlideMediaPreview({ src, alt }: { src: string; alt: string }) {
  const resolvedUrl = resolveMediaUrl(src)
  if (inferMediaType(src) === 'video') {
    return <video src={resolvedUrl} className="h-24 w-full rounded-2xl object-cover sm:w-40" muted playsInline />
  }

  return (
    <SmartImage
      alt={alt}
      className="h-24 w-full rounded-2xl sm:w-40"
      imgClassName="h-full w-full object-cover"
      src={resolvedUrl}
    />
  )
}
