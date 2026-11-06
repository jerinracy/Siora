import { Check, Mail, Phone, ShoppingBag, Trash2, X } from 'lucide-react'
import type { ContactInquiryRecord } from '../../types/models'

interface InquiryDetailModalProps {
  inquiry: ContactInquiryRecord | null
  open: boolean
  onClose: () => void
  onToggleRead: (inquiry: ContactInquiryRecord) => void
  onDelete: (inquiry: ContactInquiryRecord) => void
}

export function InquiryDetailModal({
  inquiry,
  open,
  onClose,
  onToggleRead,
  onDelete,
}: InquiryDetailModalProps) {
  if (!open || !inquiry) return null

  const formattedDate = new Date(inquiry.createdAt).toLocaleString('en-US', {
    weekday: 'short',
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Modal Dialog */}
      <div className="relative w-full max-w-3xl rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-950 sm:p-8">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-5 dark:border-slate-800">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-[0.25em] text-[#937854] dark:text-[#c5a880]">
                Customer Concierge Inquiry
              </span>
              <span
                className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${
                  inquiry.isRead
                    ? 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                    : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400'
                }`}
              >
                {inquiry.isRead ? 'Read' : 'New / Unread'}
              </span>
            </div>
            <h2 className="mt-1 text-xl font-semibold tracking-tight text-slate-900 dark:text-slate-100 sm:text-2xl">
              {inquiry.subject}
            </h2>
            <p className="mt-1 text-xs text-slate-500">Received on {formattedDate}</p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close inquiry details"
            className="rounded-full p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-300"
          >
            <X size={20} />
          </button>
        </div>

        {/* Sender Meta Box */}
        <div className="my-6 grid grid-cols-1 gap-4 rounded-2xl border border-slate-100 bg-slate-50/75 p-4 dark:border-slate-850 dark:bg-slate-900/40 sm:grid-cols-2">
          <div>
            <span className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
              Customer Name
            </span>
            <p className="mt-0.5 text-sm font-semibold text-slate-900 dark:text-slate-100">
              {inquiry.name}
            </p>
          </div>

          <div>
            <span className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
              Email Address
            </span>
            <p className="mt-0.5 text-sm font-medium text-slate-800 dark:text-slate-200">
              <a
                href={`mailto:${inquiry.email}?subject=Re: ${encodeURIComponent(inquiry.subject)}`}
                className="hover:underline hover:text-[#937854] dark:hover:text-[#c5a880]"
              >
                {inquiry.email}
              </a>
            </p>
          </div>

          {inquiry.phone && (
            <div>
              <span className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                Phone Number
              </span>
              <p className="mt-0.5 text-sm font-medium text-slate-800 dark:text-slate-200">
                <a
                  href={`tel:${inquiry.phone}`}
                  className="hover:underline hover:text-[#937854] dark:hover:text-[#c5a880]"
                >
                  {inquiry.phone}
                </a>
              </p>
            </div>
          )}

          {inquiry.orderId && (
            <div>
              <span className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                Referenced Order
              </span>
              <div className="mt-0.5 flex items-center gap-1.5 text-sm font-semibold text-slate-900 dark:text-slate-100">
                <ShoppingBag size={14} className="text-[#937854] dark:text-[#c5a880]" />
                <code>{inquiry.orderId}</code>
              </div>
            </div>
          )}
        </div>

        {/* Message Content */}
        <div>
          <span className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
            Message
          </span>
          <div className="mt-2 max-h-60 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-4 text-sm leading-relaxed text-slate-800 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 whitespace-pre-wrap">
            {inquiry.message}
          </div>
        </div>

        {/* Action Buttons */}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-5 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <a
              href={`mailto:${inquiry.email}?subject=Re: ${encodeURIComponent(inquiry.subject)}`}
              className="inline-flex items-center gap-1.5 rounded-full bg-slate-900 px-4 py-2 text-xs font-semibold uppercase tracking-wider text-white shadow-sm transition hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-200"
            >
              <Mail size={14} />
              Reply via Email
            </a>
            {inquiry.phone && (
              <a
                href={`tel:${inquiry.phone}`}
                className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-semibold uppercase tracking-wider text-slate-700 shadow-sm transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                <Phone size={14} />
                Call
              </a>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onToggleRead(inquiry)}
              className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-600 transition hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <Check size={14} />
              {inquiry.isRead ? 'Mark as Unread' : 'Mark as Read'}
            </button>
            <button
              type="button"
              onClick={() => onDelete(inquiry)}
              aria-label="Delete inquiry"
              className="inline-flex items-center gap-1.5 rounded-full border border-red-200 px-3.5 py-2 text-xs font-medium text-red-600 transition hover:bg-red-50 dark:border-red-900/40 dark:hover:bg-red-950/40"
            >
              <Trash2 size={14} />
              Delete
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

