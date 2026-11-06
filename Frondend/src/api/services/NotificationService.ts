import type { Notification, NotificationFilters, NotificationList } from '../../types/models'
import { api } from '../axios'
import { endpoints } from '../endpoints'
import { getApiBaseUrl } from '../utils/mediaUrl'

interface NotificationPayload {
  id: string
  type: Notification['type']
  title: string
  message: string
  severity: Notification['severity']
  related_type?: string | null
  related_id?: string | null
  is_read: boolean
  read_at?: string | null
  created_at: string
  metadata?: Record<string, unknown> | null
}

function mapNotification(payload: NotificationPayload): Notification {
  return {
    id: payload.id,
    type: payload.type,
    title: payload.title,
    message: payload.message,
    severity: payload.severity,
    relatedType: payload.related_type ?? null,
    relatedId: payload.related_id ?? null,
    isRead: Boolean(payload.is_read),
    readAt: payload.read_at ?? null,
    createdAt: payload.created_at,
    metadata: payload.metadata ?? null,
  }
}

function mapList(payload: {
  items: NotificationPayload[]
  total: number
  unread_count: number
  skip: number
  limit: number
}): NotificationList {
  return {
    items: (payload.items ?? []).map(mapNotification),
    total: payload.total ?? 0,
    unreadCount: payload.unread_count ?? 0,
    skip: payload.skip ?? 0,
    limit: payload.limit ?? 20,
  }
}

/**
 * WebSocket endpoint derived from the configured API base URL, so local HTTP
 * development uses `ws://` and an HTTPS deployment uses `wss://` without any
 * hardcoded host.
 */
export function getNotificationsWsUrl(ticket: string): string {
  const base = getApiBaseUrl().replace(/\/+$/, '')
  const wsPath = endpoints.notificationsWsTicket.replace('/ws-ticket', '/ws')
  const url = `${base}${wsPath.startsWith('/') ? wsPath : `/${wsPath}`}`

  // A relative base (e.g. "/api", used by the Docker/nginx deployment so the
  // bundle stays host-agnostic) carries no scheme or host. Derive both from
  // the page so the socket targets this origin instead of a missing host,
  // which would otherwise produce the invalid "ws:///api/...".
  if (url.startsWith('/')) {
    const scheme = window.location.protocol === 'https:' ? 'wss://' : 'ws://'
    return `${scheme}${window.location.host}${url}?ticket=${encodeURIComponent(ticket)}`
  }

  const protocol = url.startsWith('https://') ? 'wss://' : 'ws://'
  const withoutScheme = url.replace(/^https?:\/\//, '')
  return `${protocol}${withoutScheme}?ticket=${encodeURIComponent(ticket)}`
}

export const NotificationService = {
  getAll: async (filters: NotificationFilters = {}): Promise<NotificationList> => {
    const params: Record<string, unknown> = {}
    if (filters.type) params.type = filters.type
    if (filters.isRead !== undefined) params.is_read = filters.isRead
    if (filters.skip !== undefined) params.skip = filters.skip
    if (filters.limit !== undefined) params.limit = filters.limit

    const { data } = await api.get(endpoints.notifications, { params })
    return mapList(data)
  },

  getUnreadCount: async (): Promise<number> => {
    const { data } = await api.get(endpoints.notificationsUnreadCount)
    return data?.unread_count ?? 0
  },

  markAsRead: async (id: string): Promise<Notification> => {
    const { data } = await api.patch(endpoints.notificationRead(id))
    return mapNotification(data)
  },

  markAllAsRead: async (): Promise<number> => {
    const { data } = await api.patch(endpoints.notificationsReadAll)
    return data?.updated ?? 0
  },

  /**
   * Short-lived ticket for the WebSocket handshake. Browsers cannot send an
   * Authorization header when opening a socket, and access tokens must not be
   * placed in a query string.
   */
  createWsTicket: async (): Promise<string> => {
    const { data } = await api.post(endpoints.notificationsWsTicket)
    return data?.ticket
  },
}
