import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Headset, Loader2, MessageCircle, PhoneCall, X } from 'lucide-react'
import { SupportService } from '../../api/services/SupportService'
import { useAuth } from '../../context/AuthContext'
import { useApiQuery } from '../../hooks/useApiQuery'

type SupportMode = 'chat' | 'call'

function parseSafeOrigin(rawUrl: string): { baseUrl: string; origin: string } | null {
  const trimmed = rawUrl.trim().replace(/\/+$/, '')
  if (!trimmed) return null
  try {
    const parsed = new URL(trimmed)
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null
    return { baseUrl: trimmed, origin: parsed.origin }
  } catch {
    return null
  }
}

export function AISupportWidget() {
  const { isAuthenticated, user } = useAuth()
  const [isOpen, setIsOpen] = useState(false)
  const [selectedMode, setSelectedMode] = useState<SupportMode>('chat')
  const [customerToken, setCustomerToken] = useState<string | null>(null)
  const [tokenLoading, setTokenLoading] = useState(false)
  const [tokenError, setTokenError] = useState<string | null>(null)
  const [iframeLoaded, setIframeLoaded] = useState(false)
  const iframeRef = useRef<HTMLIFrameElement | null>(null)

  const configQuery = useApiQuery({
    queryKey: ['support-public-config'],
    queryFn: () => SupportService.getPublicConfig(),
  })

  const config = configQuery.data
  const userType: 'customer' | 'guest' = isAuthenticated ? 'customer' : 'guest'

  const canChat = config
    ? isAuthenticated
      ? config.enableLoggedInChat
      : config.enableGuestChat
    : false
  const canCall = config
    ? isAuthenticated
      ? config.enableLoggedInCall
      : config.enableGuestCall
    : false

  const activeMode: SupportMode = useMemo(() => {
    if (selectedMode === 'call' && canCall) return 'call'
    if (selectedMode === 'chat' && canChat) return 'chat'
    return canChat ? 'chat' : 'call'
  }, [selectedMode, canChat, canCall])

  const targetEndpoint = useMemo(
    () => (config ? parseSafeOrigin(config.aiSystemBaseUrl) : null),
    [config],
  )

  // Clear scoped token whenever user logs out or switches accounts
  useEffect(() => {
    if (!isAuthenticated) {
      setCustomerToken(null)
      setTokenError(null)
    }
  }, [isAuthenticated, user?.id])

  // Fetch short-lived scoped JWT when a logged-in customer opens the widget
  useEffect(() => {
    if (!isOpen || !isAuthenticated || customerToken) return

    let cancelled = false
    setTokenLoading(true)
    setTokenError(null)

    SupportService.createWidgetSession()
      .then((session) => {
        if (!cancelled) setCustomerToken(session.token)
      })
      .catch(() => {
        if (!cancelled) {
          setTokenError('Unable to initialize your secure support session. You can retry or continue.')
        }
      })
      .finally(() => {
        if (!cancelled) setTokenLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [isOpen, isAuthenticated, customerToken])

  // Post handshake strictly to validated iframe origin (never pass customerToken in URL)
  const postHandshake = useCallback(() => {
    if (!targetEndpoint || !iframeRef.current?.contentWindow) return
    iframeRef.current.contentWindow.postMessage(
      {
        type: 'SIORA_SUPPORT_INIT',
        baseUrl: targetEndpoint.baseUrl,
        mode: activeMode,
        userType,
        customerToken: isAuthenticated ? customerToken : null,
      },
      targetEndpoint.origin,
    )
  }, [targetEndpoint, activeMode, userType, isAuthenticated, customerToken])

  // Respond to readiness handshake from the external widget iframe
  useEffect(() => {
    if (!isOpen || !targetEndpoint) return

    const handleMessage = (event: MessageEvent) => {
      if (event.origin !== targetEndpoint.origin) return
      const payload = event.data as { type?: string } | null
      if (
        payload &&
        (payload.type === 'SIORA_SUPPORT_READY' || payload.type === 'WIDGET_READY')
      ) {
        postHandshake()
      }
    }

    window.addEventListener('message', handleMessage)
    return () => window.removeEventListener('message', handleMessage)
  }, [isOpen, targetEndpoint, postHandshake])

  // Re-send handshake when mode or token updates after iframe has loaded
  useEffect(() => {
    if (isOpen && iframeLoaded) {
      postHandshake()
    }
  }, [isOpen, iframeLoaded, postHandshake])

  // Close on Escape
  useEffect(() => {
    if (!isOpen) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [isOpen])

  if (!config || !config.isAiEnabled || (!canChat && !canCall)) {
    return null
  }

  // Strictly only mode + userType in query string; customerToken goes via postMessage ONLY
  const iframeSrc = targetEndpoint
    ? `${targetEndpoint.baseUrl}/widget?mode=${encodeURIComponent(activeMode)}&userType=${encodeURIComponent(userType)}`
    : null

  return (
    <div className="fixed bottom-4 right-4 z-40 sm:bottom-6 sm:right-6">
      {/* Floating Support Panel */}
      {isOpen ? (
        <section
          aria-label="Live Support"
          className="mb-3 flex h-[min(560px,calc(100vh-6.5rem))] w-[calc(100vw-2rem)] max-w-[390px] flex-col overflow-hidden rounded-[24px] border border-[#e3d9c6] bg-pure-white shadow-[0_24px_70px_rgba(17,17,17,0.22)] sm:w-[390px]"
        >
          {/* Header */}
          <div className="flex items-center justify-between border-b border-white/10 bg-onyx-black px-5 py-4 text-pure-white">
            <div className="flex items-center gap-3">
              <div className="relative flex h-9 w-9 items-center justify-center rounded-full border border-champagne-gold/40 bg-champagne-gold/15 text-champagne-gold">
                <Headset size={18} />
                <span
                  aria-hidden="true"
                  className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-onyx-black bg-emerald-400"
                />
              </div>
              <div>
                <h2 className="text-sm font-semibold tracking-wide text-pure-white">
                  Live Support
                </h2>
                <p className="text-[11px] text-white/65">
                  {isAuthenticated ? `Signed in as ${user?.name?.split(' ')[0] ?? 'Customer'}` : 'Concierge assistance'}
                </p>
              </div>
            </div>

            <button
              type="button"
              aria-label="Close Live Support"
              onClick={() => setIsOpen(false)}
              className="flex h-8 w-8 items-center justify-center rounded-full text-white/70 transition hover:bg-white/10 hover:text-pure-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-champagne-gold"
            >
              <X size={18} />
            </button>
          </div>

          {/* Mode Tabs (only shown when both Chat and Call are permitted) */}
          {canChat && canCall ? (
            <div
              role="tablist"
              aria-label="Support mode"
              className="grid grid-cols-2 border-b border-[#ece4d6] bg-[#faf7f2] p-1.5"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeMode === 'chat'}
                onClick={() => {
                  setIframeLoaded(false)
                  setSelectedMode('chat')
                }}
                className={`flex items-center justify-center gap-2 rounded-xl py-2 text-xs font-semibold transition ${
                  activeMode === 'chat'
                    ? 'bg-onyx-black text-pure-white shadow-xs'
                    : 'text-on-surface-variant hover:text-onyx-black'
                }`}
              >
                <MessageCircle size={14} />
                <span>Chat</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeMode === 'call'}
                onClick={() => {
                  setIframeLoaded(false)
                  setSelectedMode('call')
                }}
                className={`flex items-center justify-center gap-2 rounded-xl py-2 text-xs font-semibold transition ${
                  activeMode === 'call'
                    ? 'bg-onyx-black text-pure-white shadow-xs'
                    : 'text-on-surface-variant hover:text-onyx-black'
                }`}
              >
                <PhoneCall size={14} />
                <span>Call</span>
              </button>
            </div>
          ) : null}

          {/* Connection Container */}
          <div className="relative flex flex-1 flex-col bg-[#fdfbf7]">
            {tokenError ? (
              <div className="border-b border-amber-200 bg-amber-50 px-4 py-2 text-xs text-amber-800">
                {tokenError}
              </div>
            ) : null}

            {!iframeSrc ? (
              <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
                <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full border border-[#e3d9c6] bg-[#f7f1e5] text-champagne-gold">
                  <Headset size={22} />
                </div>
                <h3 className="text-sm font-semibold text-onyx-black">
                  Live Support is getting ready
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-on-surface-variant">
                  Our live support channel is currently being connected. Reach our concierge team directly in the meantime.
                </p>
                <Link
                  to="/contact"
                  onClick={() => setIsOpen(false)}
                  className="mt-5 inline-flex items-center rounded-full bg-onyx-black px-5 py-2 text-xs font-medium text-pure-white transition hover:bg-champagne-gold hover:text-onyx-black"
                >
                  Contact Concierge
                </Link>
              </div>
            ) : isAuthenticated && tokenLoading ? (
              <div className="flex flex-1 flex-col items-center justify-center gap-2.5 text-on-surface-variant">
                <Loader2 size={22} className="animate-spin text-champagne-gold" />
                <p className="text-xs">Connecting your secure session...</p>
              </div>
            ) : (
              <iframe
                ref={iframeRef}
                title="Live Support"
                src={iframeSrc}
                allow="microphone; autoplay"
                onLoad={() => {
                  setIframeLoaded(true)
                  postHandshake()
                }}
                className="h-full w-full flex-1 border-0 bg-pure-white"
              />
            )}
          </div>
        </section>
      ) : null}

      {/* Collapsed Floating Launcher Button */}
      <div className="flex justify-end">
        <button
          type="button"
          aria-label={isOpen ? 'Close Live Support' : 'Open Live Support'}
          aria-expanded={isOpen}
          title="Live Support"
          onClick={() => setIsOpen((prev) => !prev)}
          className="group relative flex h-14 w-14 items-center justify-center rounded-full border border-champagne-gold/60 bg-onyx-black text-champagne-gold shadow-[0_14px_34px_rgba(17,17,17,0.32)] transition-all duration-200 hover:scale-105 hover:border-champagne-gold hover:bg-[#1a1a1a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-champagne-gold focus-visible:ring-offset-2 active:scale-95"
        >
          {isOpen ? (
            <X size={22} className="text-pure-white" />
          ) : (
            <>
              <Headset size={23} strokeWidth={1.9} />
              <span
                aria-hidden="true"
                className="absolute right-1 top-1 h-2.5 w-2.5 rounded-full border-2 border-onyx-black bg-emerald-400"
              />
            </>
          )}
          {!isOpen ? (
            <span className="pointer-events-none absolute right-full mr-3 hidden whitespace-nowrap rounded-full border border-[#e3d9c6] bg-onyx-black px-3 py-1.5 text-xs font-medium text-pure-white opacity-0 shadow-md transition-opacity duration-200 group-hover:opacity-100 sm:block">
              Live Support
            </span>
          ) : null}
        </button>
      </div>
    </div>
  )
}
