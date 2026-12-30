import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import {
  Bot,
  Eye,
  Plus,
  Search,
  Send,
  User as UserIcon,
  X,
} from 'lucide-react'
import {
  SupportService,
  type SupportTicket,
  type TicketCreatorType,
  type TicketPriority,
  type TicketStatus,
} from '../api/services/SupportService'
import { AdminPageHeader } from '../components/admin/AdminPageHeader'
import { LoadingState, StateView } from '../components/common/StateView'
import { useToast } from '../context/ToastContext'
import { useApiQuery } from '../hooks/useApiQuery'

const STATUS_OPTIONS: TicketStatus[] = ['OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED']
const PRIORITY_OPTIONS: TicketPriority[] = ['LOW', 'MEDIUM', 'HIGH']

const STATUS_LABELS: Record<TicketStatus, string> = {
  OPEN: 'Open',
  IN_PROGRESS: 'In Progress',
  RESOLVED: 'Resolved',
  CLOSED: 'Closed',
}

const PRIORITY_STYLES: Record<TicketPriority, string> = {
  LOW: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
  MEDIUM: 'bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300',
  HIGH: 'bg-rose-100 text-rose-800 dark:bg-rose-950/50 dark:text-rose-300',
}

function formatDateTime(iso: string): string {
  if (!iso) return '—'
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  return new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}

function CreateTicketModal({
  open,
  onClose,
  onCreated,
}: {
  open: boolean
  onClose: () => void
  onCreated: () => void
}) {
  const { notify } = useToast()
  const [subject, setSubject] = useState('')
  const [note, setNote] = useState('')
  const [priority, setPriority] = useState<TicketPriority>('MEDIUM')
  const [orderId, setOrderId] = useState('')
  const [guestName, setGuestName] = useState('')
  const [guestEmail, setGuestEmail] = useState('')
  const [error, setError] = useState<string | null>(null)

  const createMutation = useMutation({
    mutationFn: () =>
      SupportService.createTicket({
        subject: subject.trim(),
        note: note.trim(),
        priority,
        orderId: orderId.trim() ? Number(orderId.trim()) : null,
        guestName: guestName.trim() || null,
        guestEmail: guestEmail.trim() || null,
      }),
    onSuccess: (created) => {
      notify(`Ticket ${created.ticketNumber} created.`, 'success')
      setSubject('')
      setNote('')
      setPriority('MEDIUM')
      setOrderId('')
      setGuestName('')
      setGuestEmail('')
      setError(null)
      onCreated()
      onClose()
    },
    onError: () => {
      setError('Could not create ticket. Verify order ID or email and try again.')
    },
  })

  if (!open) return null

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    setError(null)
    if (subject.trim().length < 2 || note.trim().length < 2) {
      setError('Subject and complaint details are required.')
      return
    }
    if (orderId.trim() && Number.isNaN(Number(orderId.trim()))) {
      setError('Order ID must be a valid number.')
      return
    }
    createMutation.mutate()
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Create Support Ticket
          </h2>
          <button
            type="button"
            aria-label="Close modal"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Subject *
            </span>
            <input
              type="text"
              required
              value={subject}
              onChange={(event) => setSubject(event.target.value)}
              placeholder="e.g., Damaged bottle on arrival"
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 outline-none focus:border-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </label>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Priority
              </span>
              <select
                value={priority}
                onChange={(event) => setPriority(event.target.value as TicketPriority)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              >
                {PRIORITY_OPTIONS.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Order ID (optional)
              </span>
              <input
                type="text"
                inputMode="numeric"
                value={orderId}
                onChange={(event) => setOrderId(event.target.value)}
                placeholder="e.g., 1042"
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 outline-none focus:border-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </label>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Customer / Guest Name
              </span>
              <input
                type="text"
                value={guestName}
                onChange={(event) => setGuestName(event.target.value)}
                placeholder="Full name"
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 outline-none focus:border-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </label>

            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Email
              </span>
              <input
                type="email"
                value={guestEmail}
                onChange={(event) => setGuestEmail(event.target.value)}
                placeholder="customer@example.com"
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 outline-none focus:border-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </label>
          </div>

          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Note / Complaint Details *
            </span>
            <textarea
              rows={4}
              required
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder="Summarize the issue and any action taken..."
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 outline-none focus:border-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </label>

          {error ? <p className="text-xs font-medium text-red-600 dark:text-red-400">{error}</p> : null}

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={createMutation.isPending}
              className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-slate-800 disabled:opacity-60 dark:bg-slate-100 dark:text-slate-950"
            >
              {createMutation.isPending ? 'Creating...' : 'Create Ticket'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

function TicketDetailModal({
  ticket,
  onClose,
  onUpdated,
}: {
  ticket: SupportTicket | null
  onClose: () => void
  onUpdated: () => void
}) {
  const { notify } = useToast()
  const [appendNote, setAppendNote] = useState('')

  const appendMutation = useMutation({
    mutationFn: () =>
      SupportService.updateTicket(ticket!.id, {
        appendNote: appendNote.trim(),
      }),
    onSuccess: () => {
      setAppendNote('')
      notify('Follow-up note appended.', 'success')
      onUpdated()
      onClose()
    },
    onError: () => {
      notify('Could not append note.', 'error')
    },
  })

  if (!ticket) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
      <div className="w-full max-w-xl rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-4 flex items-start justify-between gap-3 border-b border-slate-100 pb-3 dark:border-slate-800">
          <div>
            <p className="font-mono text-xs font-semibold text-slate-500">{ticket.ticketNumber}</p>
            <h2 className="mt-0.5 text-base font-semibold text-slate-900 dark:text-slate-100">
              {ticket.subject}
            </h2>
          </div>
          <button
            type="button"
            aria-label="Close ticket details"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X size={18} />
          </button>
        </div>

        <div className="space-y-4">
          <div className="grid gap-3 rounded-xl bg-slate-50 p-3.5 text-xs dark:bg-slate-950/60 sm:grid-cols-2">
            <div>
              <span className="text-slate-500">Customer / Guest</span>
              <p className="mt-0.5 font-medium text-slate-900 dark:text-slate-100">
                {ticket.customerName || ticket.guestName || 'Guest'}
              </p>
              <p className="text-slate-500">{ticket.customerEmail || ticket.guestEmail || 'No email'}</p>
            </div>
            <div>
              <span className="text-slate-500">Created By</span>
              <p className="mt-0.5 font-medium text-slate-900 dark:text-slate-100">
                {ticket.createdByName} ({ticket.createdByType})
              </p>
              <p className="text-slate-500">
                {ticket.orderNumber ? `Order ${ticket.orderNumber}` : 'No linked order'}
              </p>
            </div>
          </div>

          <div>
            <span className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Ticket Notes
            </span>
            <div className="max-h-52 overflow-y-auto whitespace-pre-wrap rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-sm leading-relaxed text-slate-800 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200">
              {ticket.note}
            </div>
          </div>

          <form
            onSubmit={(event) => {
              event.preventDefault()
              if (!appendNote.trim()) return
              appendMutation.mutate()
            }}
            className="space-y-2.5"
          >
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Append Internal Update
              </span>
              <textarea
                rows={2}
                value={appendNote}
                onChange={(event) => setAppendNote(event.target.value)}
                placeholder="Add follow-up action or resolution summary..."
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 outline-none focus:border-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </label>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-300"
              >
                Close
              </button>
              <button
                type="submit"
                disabled={!appendNote.trim() || appendMutation.isPending}
                className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-slate-800 disabled:opacity-50 dark:bg-slate-100 dark:text-slate-950"
              >
                <Send size={13} />
                {appendMutation.isPending ? 'Saving...' : 'Append Note'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  )
}

export function AdminSupportTicketsPage() {
  const queryClient = useQueryClient()
  const { notify } = useToast()
  const [statusFilter, setStatusFilter] = useState<TicketStatus | ''>('')
  const [creatorFilter, setCreatorFilter] = useState<TicketCreatorType | ''>('')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [createOpen, setCreateOpen] = useState(false)
  const [selectedTicket, setSelectedTicket] = useState<SupportTicket | null>(null)

  const ticketsQuery = useApiQuery({
    queryKey: ['admin-support-tickets', statusFilter, creatorFilter, search, page],
    queryFn: () =>
      SupportService.listTickets({
        status: statusFilter,
        createdByType: creatorFilter,
        search,
        page,
        limit: 20,
      }),
  })

  const statusMutation = useMutation({
    mutationFn: ({ ticketId, status }: { ticketId: number; status: TicketStatus }) =>
      SupportService.updateTicket(ticketId, { status }),
    onSuccess: (updated) => {
      void queryClient.invalidateQueries({ queryKey: ['admin-support-tickets'] })
      notify(`Ticket ${updated.ticketNumber} marked ${STATUS_LABELS[updated.status]}.`, 'success')
    },
    onError: () => {
      notify('Failed to update ticket status.', 'error')
    },
  })

  const data = ticketsQuery.data
  const totalPages = data ? Math.max(1, Math.ceil(data.total / data.limit)) : 1

  return (
    <div className="space-y-5">
      <AdminPageHeader eyebrow="Support System" title="Ticket History">
        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-white"
        >
          <Plus size={15} />
          Create Ticket
        </button>
      </AdminPageHeader>

      {/* Filter Bar */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200/80 bg-white p-3.5 shadow-xs dark:border-slate-800 dark:bg-slate-900 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search
            size={15}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
          />
          <input
            type="search"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value)
              setPage(1)
            }}
            placeholder="Search by ticket #, subject, customer ID, or guest..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-xs text-slate-900 outline-none transition focus:border-slate-900 focus:bg-white dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(event) => {
              setStatusFilter(event.target.value as TicketStatus | '')
              setPage(1)
            }}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 outline-none focus:border-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
          >
            <option value="">All Statuses</option>
            {STATUS_OPTIONS.map((st) => (
              <option key={st} value={st}>
                {STATUS_LABELS[st]}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by creator"
            value={creatorFilter}
            onChange={(event) => {
              setCreatorFilter(event.target.value as TicketCreatorType | '')
              setPage(1)
            }}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 outline-none focus:border-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
          >
            <option value="">Created By: All</option>
            <option value="AI">AI</option>
            <option value="HUMAN">Human</option>
          </select>
        </div>
      </div>

      {/* Table */}
      {ticketsQuery.isLoading ? <LoadingState /> : null}
      {ticketsQuery.isError ? (
        <StateView
          title="Could not load tickets"
          description="Unable to fetch support ticket history."
          actionLabel="Retry"
          onAction={() => void ticketsQuery.refetch()}
          icon="error"
        />
      ) : null}

      {data && data.items.length === 0 ? (
        <StateView
          title="No support tickets found"
          description="Tickets filed by the external AI Support System or staff will appear here."
          actionLabel="Create Ticket"
          onAction={() => setCreateOpen(true)}
          icon="support_agent"
        />
      ) : null}

      {data && data.items.length > 0 ? (
        <div className="overflow-hidden rounded-xl border border-slate-200/80 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-slate-500 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
                  <th className="px-4 py-3 font-semibold">Ticket #</th>
                  <th className="px-4 py-3 font-semibold">Customer / Guest</th>
                  <th className="px-4 py-3 font-semibold">Order #</th>
                  <th className="px-4 py-3 font-semibold">Subject / Note</th>
                  <th className="px-4 py-3 font-semibold">Created By</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold">Created At</th>
                  <th className="px-4 py-3 text-right font-semibold">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {data.items.map((ticket) => {
                  const isAi = ticket.createdByType === 'AI'
                  return (
                    <tr
                      key={ticket.id}
                      className="transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                    >
                      <td className="whitespace-nowrap px-4 py-3.5 align-top">
                        <div className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                          {ticket.ticketNumber}
                        </div>
                        <span
                          className={`mt-1 inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold ${PRIORITY_STYLES[ticket.priority]}`}
                        >
                          {ticket.priority}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 align-top">
                        <div className="font-medium text-slate-900 dark:text-slate-100">
                          {ticket.customerName || ticket.guestName || 'Guest'}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {ticket.customerEmail || ticket.guestEmail || (ticket.customerId ? 'Registered user' : 'Anonymous')}
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 align-top font-mono text-slate-700 dark:text-slate-300">
                        {ticket.orderNumber ?? '—'}
                      </td>
                      <td className="max-w-xs px-4 py-3.5 align-top">
                        <div className="font-semibold text-slate-900 dark:text-slate-100">
                          {ticket.subject}
                        </div>
                        <p className="mt-0.5 line-clamp-2 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                          {ticket.note}
                        </p>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 align-top">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                            isAi
                              ? 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300'
                              : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                          }`}
                        >
                          {isAi ? <Bot size={12} /> : <UserIcon size={12} />}
                          {isAi ? 'AI' : 'Human'}
                        </span>
                        <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                          {ticket.createdByName}
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 align-top">
                        <select
                          aria-label={`Update status for ${ticket.ticketNumber}`}
                          value={ticket.status}
                          disabled={statusMutation.isPending}
                          onChange={(event) =>
                            statusMutation.mutate({
                              ticketId: ticket.id,
                              status: event.target.value as TicketStatus,
                            })
                          }
                          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 outline-none focus:border-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                        >
                          {STATUS_OPTIONS.map((st) => (
                            <option key={st} value={st}>
                              {STATUS_LABELS[st]}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 align-top text-slate-500 dark:text-slate-400">
                        {formatDateTime(ticket.createdAt)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-right align-top">
                        <button
                          type="button"
                          onClick={() => setSelectedTicket(ticket)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                        >
                          <Eye size={13} />
                          View
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          {totalPages > 1 ? (
            <div className="flex items-center justify-between border-t border-slate-200 px-4 py-3 text-xs text-slate-600 dark:border-slate-800 dark:text-slate-400">
              <span>
                Page {page} of {totalPages} ({data.total} tickets)
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="rounded-lg border border-slate-200 px-3 py-1 font-medium disabled:opacity-40 dark:border-slate-700"
                >
                  Previous
                </button>
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="rounded-lg border border-slate-200 px-3 py-1 font-medium disabled:opacity-40 dark:border-slate-700"
                >
                  Next
                </button>
              </div>
            </div>
          ) : null}
        </div>
      ) : null}

      <CreateTicketModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreated={() => void queryClient.invalidateQueries({ queryKey: ['admin-support-tickets'] })}
      />

      <TicketDetailModal
        ticket={selectedTicket}
        onClose={() => setSelectedTicket(null)}
        onUpdated={() => void queryClient.invalidateQueries({ queryKey: ['admin-support-tickets'] })}
      />
    </div>
  )
}
