import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Headset, Loader2, X } from 'lucide-react'
import { SupportService } from '../../api/services/SupportService'
import { useAuth } from '../../context/AuthContext'
import { useApiQuery } from '../../hooks/useApiQuery'

function resolveWidgetTarget(rawUrl: string): {
  widgetUrl: string
  origin: string
} | null {
  const trimmed = rawUrl.trim().replace(/\/+$/, '')
  if (!trimmed) return null
  try {
    const parsed = new URL(trimmed)
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null

    // Normalize pathname:
    // - If admin pasted the full project widget URL (e.g. http://host/widget/siora), keep it as-is.
    // - If admin pasted a double-appended URL (.../widget/siora/widget), strip the trailing /widget.
    // - If admin pasted only the base origin (e.g. http://host), append /widget.
    const cleanPath = parsed.pathname.replace(/\/+$/, '')
    const doubledMatch = cleanPath.match(/^(\/widget\/[^/]+)\/widget$/i)
    if (doubledMatch) {
      parsed.pathname = doubledMatch[1]
    } else if (/^\/widget\/[^/]+$/i.test(cleanPath)) {
      parsed.pathname = cleanPath
    } else if (!cleanPath || cleanPath === '/') {
      parsed.pathname = '/widget'
    } else {
      parsed.pathname = cleanPath
    }

    return { widgetUrl: parsed.toString(), origin: parsed.origin }
  } catch {
    return null
  }
}

export function AISupportWidget() {
  const { isAuthenticated, user } = useAuth()
  const [isOpen, setIsOpen] = useState(false)
  const [iframeLoaded, setIframeLoaded] = useState(false)
  const iframeRef = useRef<HTMLIFrameElement | null>(null)

  const configQuery = useApiQuery({
    queryKey: ['support-public-config'],
    queryFn: () => SupportService.getPublicConfig(),
  })

  // Fetch short-lived scoped JWT when a logged-in customer opens the widget
  const sessionQuery = useApiQuery({
    queryKey: ['support-widget-session', user?.id ?? 'guest'],
    queryFn: () => SupportService.createWidgetSession(),
    enabled: isOpen && isAuthenticated,
  })

  const config = configQuery.data
  const customerToken = isAuthenticated ? (sessionQuery.data?.token ?? null) : null
  const tokenLoading = isAuthenticated && sessionQuery.isLoading
  const tokenError =
    isAuthenticated && sessionQuery.isError
      ? 'Unable to initialize your secure support session. You can retry or continue.'
      : null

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

  const targetEndpoint = useMemo(
    () => (config ? resolveWidgetTarget(config.aiSystemBaseUrl) : null),
    [config],
  )

  // Post JWT strictly to validated iframe origin (never pass customerToken in URL)
  const postHandshake = useCallback(() => {
    if (!targetEndpoint || !iframeRef.current?.contentWindow) return
    const activeToken = isAuthenticated ? customerToken : null
    iframeRef.current.contentWindow.postMessage(
      activeToken
        ? { type: 'AISS_SET_TOKEN', token: activeToken }
        : { type: 'AISS_CLEAR_TOKEN' },
      targetEndpoint.origin,
    )
  }, [targetEndpoint, isAuthenticated, customerToken])

  // Respond to readiness handshake and minimize button from the embedded widget iframe
  useEffect(() => {
    if (!isOpen || !targetEndpoint) return

    const handleMessage = (event: MessageEvent) => {
      if (event.origin !== targetEndpoint.origin) return
      const payload = event.data as { type?: string } | null
      if (!payload) return
      if (
        payload.type === 'AISS_WIDGET_READY' ||
        payload.type === 'SIORA_SUPPORT_READY' ||
        payload.type === 'WIDGET_READY'
      ) {
        postHandshake()
      } else if (payload.type === 'AISS_WIDGET_CLOSE') {
        setIsOpen(false)
      }
    }

    window.addEventListener('message', handleMessage)
    return () => window.removeEventListener('message', handleMessage)
  }, [isOpen, targetEndpoint, postHandshake])

  // Re-send token handshake whenever auth state or token updates after iframe load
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

  const iframeSrc = targetEndpoint?.widgetUrl ?? null

  return (
    <div className="fixed bottom-4 right-4 z-40 sm:bottom-6 sm:right-6">
      {/* Floating Messenger-style Support Panel */}
      {isOpen ? (
        <section
          aria-label="Live Support"
          className="mb-3 flex h-[min(600px,calc(100vh-6.5rem))] w-[calc(100vw-2rem)] max-w-[390px] flex-col overflow-hidden rounded-[22px] border border-[#e3d9c6] bg-pure-white shadow-[0_24px_70px_rgba(17,17,17,0.22)] sm:w-[390px]"
        >
          {tokenError ? (
            <div className="border-b border-amber-200 bg-amber-50 px-4 py-2 text-xs text-amber-800">
              {tokenError}
            </div>
          ) : null}

          {!iframeSrc ? (
            <>
              <div className="flex items-center justify-between border-b border-white/10 bg-onyx-black px-5 py-4 text-pure-white">
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-full border border-champagne-gold/40 bg-champagne-gold/15 text-champagne-gold">
                    <Headset size={18} />
                  </div>
                  <h2 className="text-sm font-semibold tracking-wide text-pure-white">
                    Live Support
                  </h2>
                </div>
                <button
                  type="button"
                  aria-label="Close Live Support"
                  onClick={() => setIsOpen(false)}
                  className="flex h-8 w-8 items-center justify-center rounded-full text-white/70 transition hover:bg-white/10 hover:text-pure-white"
                >
                  <X size={18} />
                </button>
              </div>
              <div className="flex flex-1 flex-col items-center justify-center bg-[#fdfbf7] px-6 text-center">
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
            </>
          ) : isAuthenticated && tokenLoading ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-2.5 bg-[#fdfbf7] text-on-surface-variant">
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
