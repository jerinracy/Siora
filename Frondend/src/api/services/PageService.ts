import { CmsPage, CmsPageListItem, ContactInquiryPayload, ContactInquiryRecord } from '../../types/models'
import { api } from '../axios'
import { endpoints } from '../endpoints'

export const PageService = {
  getPublishedPages: async (): Promise<CmsPageListItem[]> => {
    const { data } = await api.get(endpoints.pages)
    return (data ?? []).map((item: any) => ({
      id: item.id,
      slug: item.slug,
      title: item.title,
      metaDescription: item.meta_description,
      isPublished: item.is_published,
      updatedAt: item.updated_at,
    }))
  },

  getBySlug: async (slug: string): Promise<CmsPage> => {
    const { data } = await api.get(endpoints.pageDetails(slug))
    return {
      id: data.id,
      slug: data.slug,
      title: data.title,
      content: data.content,
      metaDescription: data.meta_description,
      isPublished: data.is_published,
      createdAt: data.created_at,
      updatedAt: data.updated_at,
    }
  },

  submitContactInquiry: async (payload: ContactInquiryPayload): Promise<{ success: boolean; message: string }> => {
    const { data } = await api.post(endpoints.contactInquiry, payload)
    return data
  },

  // Admin endpoints
  getAdminPages: async (): Promise<CmsPageListItem[]> => {
    const { data } = await api.get(endpoints.adminPages)
    return (data ?? []).map((item: any) => ({
      id: item.id,
      slug: item.slug,
      title: item.title,
      metaDescription: item.meta_description,
      isPublished: item.is_published,
      updatedAt: item.updated_at,
    }))
  },

  getAdminPageById: async (id: number | string): Promise<CmsPage> => {
    const { data } = await api.get(endpoints.adminPageDetails(id))
    return {
      id: data.id,
      slug: data.slug,
      title: data.title,
      content: data.content,
      metaDescription: data.meta_description,
      isPublished: data.is_published,
      createdAt: data.created_at,
      updatedAt: data.updated_at,
    }
  },

  create: async (payload: Partial<CmsPage>): Promise<CmsPage> => {
    const { data } = await api.post(endpoints.adminPages, {
      title: payload.title,
      slug: payload.slug,
      content: payload.content,
      meta_description: payload.metaDescription,
      is_published: payload.isPublished ?? true,
    })
    return {
      id: data.id,
      slug: data.slug,
      title: data.title,
      content: data.content,
      metaDescription: data.meta_description,
      isPublished: data.is_published,
      createdAt: data.created_at,
      updatedAt: data.updated_at,
    }
  },

  update: async (id: number | string, payload: Partial<CmsPage>): Promise<CmsPage> => {
    const { data } = await api.put(endpoints.adminPageDetails(id), {
      title: payload.title,
      slug: payload.slug,
      content: payload.content,
      meta_description: payload.metaDescription,
      is_published: payload.isPublished,
    })
    return {
      id: data.id,
      slug: data.slug,
      title: data.title,
      content: data.content,
      metaDescription: data.meta_description,
      isPublished: data.is_published,
      createdAt: data.created_at,
      updatedAt: data.updated_at,
    }
  },

  delete: async (id: number | string): Promise<void> => {
    await api.delete(endpoints.adminPageDetails(id))
  },

  getInquiries: async (): Promise<ContactInquiryRecord[]> => {
    const { data } = await api.get(endpoints.adminInquiries)
    return (data ?? []).map((item: any) => ({
      id: item.id,
      name: item.name,
      email: item.email,
      phone: item.phone,
      subject: item.subject,
      orderId: item.order_id,
      message: item.message,
      isRead: item.is_read,
      createdAt: item.created_at,
    }))
  },

  toggleInquiryRead: async (id: number | string): Promise<ContactInquiryRecord> => {
    const { data } = await api.patch(endpoints.adminInquiryToggleRead(id))
    return {
      id: data.id,
      name: data.name,
      email: data.email,
      phone: data.phone,
      subject: data.subject,
      orderId: data.order_id,
      message: data.message,
      isRead: data.is_read,
      createdAt: data.created_at,
    }
  },

  deleteInquiry: async (id: number | string): Promise<void> => {
    await api.delete(endpoints.adminInquiryDetails(id))
  },
}

