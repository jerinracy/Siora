import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PropsWithChildren,
} from 'react'

import { NotificationService, getNotificationsWsUrl } from '../api/services/NotificationService'
import { useAuth } from './AuthContext'
import { isDemoSession } from '../api/demo'
import type { Notification } from '../types/models'
import { isAdminRole } from '../utils/auth'
import { ACCESS_TOKEN_KEY } from '../constants/storage'

export type NotificationConnectionState = 'connecting' | 'live' | 'reconnecting' | 'offline'

interface NotificationContextValue {
  /** Most recent notifications, newest first. */
  notifications: Notification[]
  unreadCount: number
  isLoading: boolean
  error: string | null
  connectionState: NotificationConnectionState
  /** Re-reads the persisted state over REST (also used after reconnecting). */
  refresh: () => Promise<void>
  markAsRead: (id: string) => Promise<void>
  markAllAsRead: () => Promise<void>
}

const NotificationContext = createContext<NotificationContextValue | undefined>(undefined)

const RECENT_LIMIT = 15
const HEARTBEAT_MS = 25_000
const MAX_BACKOFF_MS = 30_000

/** Bounded exponential backoff with jitter, so a restarting API does not get
 * a thundering herd of reconnects. */
function nextDelay(attempt: number): number {
  const base = Math.min(1000 * 2 ** Math.max(0, attempt - 1), MAX_BACKOFF_MS)
  return base + Math.floor(Math.random() * 500)
}

interface SocketEvent {
  event: string
  data: Notification
}

/**
 * Single owner of the admin notification state and the one WebSocket the admin
 * dashboard opens (mounted once in AdminLayout, not per page).
 *
 * The socket is only a delivery mechanism: the database is the source of truth,
 * so every connect (including the first one) resynchronises through REST, and
 * events are deduplicated by notification id before they reach the UI.
 */
export function NotificationProvider({ children }: PropsWithChildren) {
  const { user } = useAuth()
  const isAdmin = isAdminRole(user?.role)

  const [notifications, setNotifications] = useState<Notification[]>([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [connectionState, setConnectionState] = useState<NotificationConnectionState>('offline')

  const socketRef = useRef<WebSocket | null>(null)
  const reconnectTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const heartbeatTimer = useRef<ReturnType<typeof setInterval> | null>(null)
  const attemptRef = useRef(0)
  const disposedRef = useRef(false)

  const refresh = useCallback(async () => {
    if (!isAdmin) {
      setNotifications([])
      setUnreadCount(0)
      setIsLoading(false)
      return
    }

    try {
      const [page, unread] = await Promise.all([
        NotificationService.getAll({ limit: RECENT_LIMIT }),
        NotificationService.getUnreadCount(),
      ])
      setNotifications(page.items)
      setUnreadCount(unread)
      setError(null)
    } catch {
      setError('Notifications are unavailable right now.')
    } finally {
      setIsLoading(false)
    }
  }, [isAdmin])

  const ingest = useCallback((incoming: Notification) => {
    setNotifications((current) => {
      // A reconnect can replay events the REST fetch already returned.
      if (current.some((item) => item.id === incoming.id)) return current
      return [incoming, ...current].slice(0, RECENT_LIMIT)
    })
    setUnreadCount((current) => current + 1)
  }, [])

  const markAsRead = useCallback(
    async (id: string) => {
      const previous = notifications
      const previousUnread = unreadCount

      // Optimistic: the click navigates immediately, so the badge must not lag.
      setNotifications((current) =>
        current.map((item) =>
          item.id === id
            ? { ...item, isRead: true, readAt: item.readAt ?? new Date().toISOString() }
            : item,
        ),
      )
      setUnreadCount((current) => Math.max(0, current - 1))

      try {
        await NotificationService.markAsRead(id)
      } catch {
        setNotifications(previous)
        setUnreadCount(previousUnread)
      }
    },
    [notifications, unreadCount],
  )

  const markAllAsRead = useCallback(async () => {
    const previous = notifications
    const previousUnread = unreadCount

    setNotifications((current) =>
      current.map((item) =>
        item.isRead ? item : { ...item, isRead: true, readAt: new Date().toISOString() },
      ),
    )
    setUnreadCount(0)

    try {
      await NotificationService.markAllAsRead()
    } catch {
      setNotifications(previous)
      setUnreadCount(previousUnread)
    }
  }, [notifications, unreadCount])

  useEffect(() => {
    // Deferred like AuthContext's initial load: the fetch resolves state after
    // the first render rather than during it.
    queueMicrotask(() => {
      void refresh()
    })
  }, [refresh])

  useEffect(() => {
    if (!isAdmin) return

    disposedRef.current = false
    let socket: WebSocket | null = null

    const clearTimers = () => {
      if (reconnectTimer.current) {
        clearTimeout(reconnectTimer.current)
        reconnectTimer.current = null
      }
      if (heartbeatTimer.current) {
        clearInterval(heartbeatTimer.current)
        heartbeatTimer.current = null
      }
    }

    const scheduleReconnect = () => {
      if (disposedRef.current) return
      attemptRef.current += 1
      setConnectionState('reconnecting')
      reconnectTimer.current = setTimeout(() => {
        void open()
      }, nextDelay(attemptRef.current))
    }

    const open = async () => {
      if (isDemoSession()) {
        setConnectionState('offline')
        return
      }
      if (disposedRef.current || !localStorage.getItem(ACCESS_TOKEN_KEY)) return

      try {
        setConnectionState(attemptRef.current === 0 ? 'connecting' : 'reconnecting')
        const ticket = await NotificationService.createWsTicket()
        if (disposedRef.current) return

        const url = getNotificationsWsUrl(ticket)
        socket = new WebSocket(url)
        socketRef.current = socket

        socket.onopen = () => {
          attemptRef.current = 0
          setConnectionState('live')
          // Reconcile with the database: events that arrived while we were
          // disconnected are picked up here.
          void refresh()
          heartbeatTimer.current = setInterval(() => {
            if (socket?.readyState === WebSocket.OPEN) socket.send('ping')
          }, HEARTBEAT_MS)
        }

        socket.onmessage = (message) => {
          try {
            const payload = JSON.parse(message.data as string) as SocketEvent
            if (payload?.event !== 'notification.created' || !payload.data?.id) return
            ingest(payload.data)
          } catch {
            // Ignore anything that is not a notification envelope.
          }
        }

        socket.onerror = () => socket?.close()
        socket.onclose = () => {
          clearTimers()
          socketRef.current = null
          if (disposedRef.current) return
          // The token may have expired while the socket was down.
          if (!localStorage.getItem(ACCESS_TOKEN_KEY)) {
            setConnectionState('offline')
            return
          }
          scheduleReconnect()
        }
      } catch {
        scheduleReconnect()
      }
    }

    void open()

    return () => {
      disposedRef.current = true
      clearTimers()
      socketRef.current?.close()
      socketRef.current = null
    }
  }, [isAdmin, ingest, refresh])

  const value = useMemo<NotificationContextValue>(
    () => ({
      notifications,
      unreadCount,
      isLoading,
      error,
      connectionState,
      refresh,
      markAsRead,
      markAllAsRead,
    }),
    [connectionState, error, isLoading, markAllAsRead, markAsRead, notifications, refresh, unreadCount],
  )

  return <NotificationContext.Provider value={value}>{children}</NotificationContext.Provider>
}

export function useNotifications() {
  const context = useContext(NotificationContext)

  if (!context) {
    throw new Error('useNotifications must be used inside NotificationProvider')
  }

  return context
}
