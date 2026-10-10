import { createContext, PropsWithChildren, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { MaterialIcon } from '../components/ui/MaterialIcon'

export type ToastVariant = 'success' | 'info' | 'error'

export interface Toast {
  id: number
  message: string
  variant: ToastVariant
}

interface ToastContextValue {
  notify: (message: string, variant?: ToastVariant) => void
}

const ToastContext = createContext<ToastContextValue | undefined>(undefined)

const TOAST_DURATION_MS = 3600

const VARIANT_STYLES: Record<ToastVariant, { icon: string; iconClass: string }> = {
  success: { icon: 'check_circle', iconClass: 'text-champagne-gold' },
  info: { icon: 'info', iconClass: 'text-white/70' },
  error: { icon: 'error', iconClass: 'text-red-400' },
}

function ToastCard({ toast, onDismiss }: { toast: Toast; onDismiss: (id: number) => void }) {
  const { icon, iconClass } = VARIANT_STYLES[toast.variant]

  return (
    <div
      className="siora-toast pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-2xl border border-white/10 bg-onyx-black px-4 py-3.5 text-pure-white shadow-[0_18px_44px_rgba(17,17,17,0.35)]"
      role="status"
    >
      <span className={`mt-0.5 shrink-0 ${iconClass}`}>
        <MaterialIcon name={icon} className="text-[20px]" />
      </span>
      <p className="flex-1 font-body-md text-[15px] leading-6">{toast.message}</p>
      <button
        type="button"
        aria-label="Dismiss notification"
        className="shrink-0 rounded-full p-1 text-white/50 transition hover:bg-white/10 hover:text-white"
        onClick={() => onDismiss(toast.id)}
      >
        <MaterialIcon name="close" className="text-[18px]" />
      </button>
    </div>
  )
}

/**
 * Bottom-right notifications for feedback that would otherwise be instant and
 * silent, such as signing in or out. Toasts slide in, pause on hover, and can
 * be dismissed before they time out.
 */
export function ToastProvider({ children }: PropsWithChildren) {
  const [toasts, setToasts] = useState<Toast[]>([])
  const nextId = useRef(1)
  const timers = useRef(new Map<number, ReturnType<typeof setTimeout>>())

  const dismiss = useCallback((id: number) => {
    const timer = timers.current.get(id)
    if (timer) {
      clearTimeout(timer)
      timers.current.delete(id)
    }
    setToasts((current) => current.filter((toast) => toast.id !== id))
  }, [])

  const notify = useCallback(
    (message: string, variant: ToastVariant = 'success') => {
      const id = nextId.current
      nextId.current += 1
      setToasts((current) => [...current.slice(-2), { id, message, variant }])
      timers.current.set(
        id,
        setTimeout(() => dismiss(id), TOAST_DURATION_MS),
      )
    },
    [dismiss],
  )

  useEffect(() => {
    const pending = timers.current
    return () => {
      pending.forEach((timer) => clearTimeout(timer))
      pending.clear()
    }
  }, [])

  const value = useMemo<ToastContextValue>(() => ({ notify }), [notify])

  return (
    <ToastContext.Provider value={value}>
      {children}
      {createPortal(
        <div className="pointer-events-none fixed inset-x-0 bottom-0 z-[70] flex flex-col items-center gap-2.5 p-4 sm:inset-x-auto sm:right-0 sm:items-end sm:p-6">
          {toasts.map((toast) => (
            <ToastCard key={toast.id} onDismiss={dismiss} toast={toast} />
          ))}
        </div>,
        document.body,
      )}
    </ToastContext.Provider>
  )
}

export function useToast() {
  const context = useContext(ToastContext)

  if (!context) {
    throw new Error('useToast must be used inside ToastProvider')
  }

  return context
}