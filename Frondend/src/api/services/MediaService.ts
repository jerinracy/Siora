import { api } from '../axios'
import { endpoints } from '../endpoints'

export const MediaService = {
  upload: async (file: File, folder?: string) => {
    const formData = new FormData()
    formData.append('file', file)
    const { data } = await api.post<{ url: string }>(endpoints.mediaUpload, formData, {
      params: folder ? { folder } : undefined,
    })
    return data.url
  },
}
