import { api } from '../axios'
import { endpoints } from '../endpoints'

export type TicketStatus = 'OPEN' | 'IN_PROGRESS' | 'RESOLVED' | 'CLOSED'
export type TicketPriority = 'LOW' | 'MEDIUM' | 'HIGH'
export type TicketCreatorType = 'AI' | 'HUMAN'

export interface PublicSupportConfig {
  isAiEnabled: boolean
  aiSystemBaseUrl: string
  enableLoggedInChat: boolean
  enableLoggedInCall: boolean
  enableGuestChat: boolean
  enableGuestCall: boolean
}

export interface AdminSupportConfig extends PublicSupportConfig {
  apiKeyPrefix: string | null
  hasApiKey: boolean
  updatedAt: string
}

export interface AdminSupportConfigUpdate {
  aiSystemBaseUrl?: string
  isAiEnabled?: boolean
  enableLoggedInChat?: boolean
  enableLoggedInCall?: boolean
  enableGuestChat?: boolean
  enableGuestCall?: boolean
}

export interface GeneratedApiKey {
  apiKey: string
  apiKeyPrefix: string
  updatedAt: string
}

export interface WidgetSession {
  token: string
  expiresIn: number
}

export interface SupportTicket {
  id: number
  ticketNumber: string
  customerId: string | null
  customerName: string | null
  customerEmail: string | null
  guestName: string | null
  guestEmail: string | null
  orderId: number | null
  orderNumber: string | null
  subject: string
  note: string
  status: TicketStatus
  priority: TicketPriority
  createdByType: TicketCreatorType
  createdByName: string
  createdAt: string
  updatedAt: string
}

export interface SupportTicketList {
  items: SupportTicket[]
  total: number
  page: number
  limit: number
}

export interface CreateAdminTicketPayload {
  subject: string
  note: string
  priority?: TicketPriority
  orderId?: number | null
  customerId?: string | null
  guestName?: string | null
  guestEmail?: string | null
}

export interface UpdateAdminTicketPayload {
  status?: TicketStatus
  priority?: TicketPriority
  note?: string
  appendNote?: string
}

/* eslint-disable @typescript-eslint/no-explicit-any */
function mapPublicConfig(data: any): PublicSupportConfig {
  return {
    isAiEnabled: Boolean(data?.is_ai_enabled),
    aiSystemBaseUrl: String(data?.ai_system_base_url ?? ''),
    enableLoggedInChat: Boolean(data?.enable_logged_in_chat),
    enableLoggedInCall: Boolean(data?.enable_logged_in_call),
    enableGuestChat: Boolean(data?.enable_guest_chat),
    enableGuestCall: Boolean(data?.enable_guest_call),
  }
}

function mapAdminConfig(data: any): AdminSupportConfig {
  return {
    ...mapPublicConfig(data),
    apiKeyPrefix: data?.api_key_prefix ?? null,
    hasApiKey: Boolean(data?.has_api_key),
    updatedAt: String(data?.updated_at ?? ''),
  }
}

function mapTicket(data: any): SupportTicket {
  return {
    id: Number(data.id),
    ticketNumber: String(data.ticket_number),
    customerId: data.customer_id ?? null,
    customerName: data.customer_name ?? null,
    customerEmail: data.customer_email ?? null,
    guestName: data.guest_name ?? null,
    guestEmail: data.guest_email ?? null,
    orderId: data.order_id ?? null,
    orderNumber: data.order_number ?? null,
    subject: String(data.subject ?? ''),
    note: String(data.note ?? ''),
    status: data.status as TicketStatus,
    priority: data.priority as TicketPriority,
    createdByType: data.created_by_type as TicketCreatorType,
    createdByName: String(data.created_by_name ?? ''),
    createdAt: String(data.created_at ?? ''),
    updatedAt: String(data.updated_at ?? ''),
  }
}
/* eslint-enable @typescript-eslint/no-explicit-any */

export const SupportService = {
  getPublicConfig: async (): Promise<PublicSupportConfig> => {
    const { data } = await api.get(endpoints.supportPublicConfig)
    return mapPublicConfig(data)
  },

  createWidgetSession: async (): Promise<WidgetSession> => {
    const { data } = await api.post(endpoints.supportWidgetSession)
    return {
      token: String(data.token),
      expiresIn: Number(data.expires_in ?? 1800),
    }
  },

  getAdminConfig: async (): Promise<AdminSupportConfig> => {
    const { data } = await api.get(endpoints.adminSupportConfig)
    return mapAdminConfig(data)
  },

  updateAdminConfig: async (payload: AdminSupportConfigUpdate): Promise<AdminSupportConfig> => {
    const body: Record<string, unknown> = {}
    if (payload.aiSystemBaseUrl !== undefined) body.ai_system_base_url = payload.aiSystemBaseUrl
    if (payload.isAiEnabled !== undefined) body.is_ai_enabled = payload.isAiEnabled
    if (payload.enableLoggedInChat !== undefined) body.enable_logged_in_chat = payload.enableLoggedInChat
    if (payload.enableLoggedInCall !== undefined) body.enable_logged_in_call = payload.enableLoggedInCall
    if (payload.enableGuestChat !== undefined) body.enable_guest_chat = payload.enableGuestChat
    if (payload.enableGuestCall !== undefined) body.enable_guest_call = payload.enableGuestCall

    const { data } = await api.put(endpoints.adminSupportConfig, body)
    return mapAdminConfig(data)
  },

  generateApiKey: async (): Promise<GeneratedApiKey> => {
    const { data } = await api.post(endpoints.adminSupportApiKeyGenerate)
    return {
      apiKey: String(data.api_key),
      apiKeyPrefix: String(data.api_key_prefix),
      updatedAt: String(data.updated_at ?? ''),
    }
  },

  listTickets: async (params?: {
    status?: TicketStatus | ''
    createdByType?: TicketCreatorType | ''
    search?: string
    page?: number
    limit?: number
  }): Promise<SupportTicketList> => {
    const query: Record<string, unknown> = {}
    if (params?.status) query.status = params.status
    if (params?.createdByType) query.created_by_type = params.createdByType
    if (params?.search?.trim()) query.search = params.search.trim()
    if (params?.page) query.page = params.page
    if (params?.limit) query.limit = params.limit

    const { data } = await api.get(endpoints.adminSupportTickets, { params: query })
    return {
      items: Array.isArray(data?.items) ? data.items.map(mapTicket) : [],
      total: Number(data?.total ?? 0),
      page: Number(data?.page ?? 1),
      limit: Number(data?.limit ?? 20),
    }
  },

  createTicket: async (payload: CreateAdminTicketPayload): Promise<SupportTicket> => {
    const { data } = await api.post(endpoints.adminSupportTickets, {
      subject: payload.subject,
      note: payload.note,
      priority: payload.priority ?? 'MEDIUM',
      order_id: payload.orderId || null,
      customer_id: payload.customerId || null,
      guest_name: payload.guestName || null,
      guest_email: payload.guestEmail || null,
    })
    return mapTicket(data)
  },

  updateTicket: async (ticketId: number, payload: UpdateAdminTicketPayload): Promise<SupportTicket> => {
    const body: Record<string, unknown> = {}
    if (payload.status !== undefined) body.status = payload.status
    if (payload.priority !== undefined) body.priority = payload.priority
    if (payload.note !== undefined) body.note = payload.note
    if (payload.appendNote !== undefined) body.append_note = payload.appendNote

    const { data } = await api.patch(endpoints.adminSupportTicketDetails(ticketId), body)
    return mapTicket(data)
  },
}
