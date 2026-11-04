import { useMemo, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import {
  Check,
  CheckCircle2,
  ExternalLink,
  Eye,
  FilePlus,
  FileText,
  Mail,
  MessageSquare,
  Pencil,
  Phone,
  Search,
  ShoppingBag,
  Trash2,
} from 'lucide-react'
import { PageService } from '../api/services/PageService'
import { InquiryDetailModal } from '../components/admin/InquiryDetailModal'
import { PageModal } from '../components/admin/PageModal'
import { LoadingState, StateView } from '../components/common/StateView'
import { ConfirmDialog } from '../components/ui/ConfirmDialog'
import { useApiQuery } from '../hooks/useApiQuery'
import type { CmsPage, CmsPageListItem, ContactInquiryRecord } from '../types/models'

export function AdminPagesPage() {
  const queryClient = useQueryClient()
  const [activeTab, setActiveTab] = useState<'pages' | 'inquiries'>('pages')
  const [search, setSearch] = useState('')

  // Pages Query & Mutations
  const pagesQuery = useApiQuery({
    queryKey: ['admin', 'pages'],
    queryFn: () => PageService.getAdminPages(),
  })

  const [pageModalOpen, setPageModalOpen] = useState(false)
  const [editingPage, setEditingPage] = useState<CmsPageListItem | null>(null)
  const [pageToDelete, setPageToDelete] = useState<CmsPageListItem | null>(null)

  const createPageMutation = useMutation({
    mutationFn: (data: Partial<CmsPage>) => PageService.create(data),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'pages'] })
      void queryClient.invalidateQueries({ queryKey: ['cms-page'] })
    },
  })

  const updatePageMutation = useMutation({
    mutationFn: ({ id, data }: { id: number; data: Partial<CmsPage> }) =>
      PageService.update(id, data),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'pages'] })
      void queryClient.invalidateQueries({ queryKey: ['cms-page'] })
    },
  })

  const deletePageMutation = useMutation({
    mutationFn: (id: number) => PageService.delete(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'pages'] })
      void queryClient.invalidateQueries({ queryKey: ['cms-page'] })
    },
  })

  // Inquiries Query & Mutations
  const inquiriesQuery = useApiQuery({
    queryKey: ['admin', 'inquiries'],
    queryFn: () => PageService.getInquiries(),
  })

  const [selectedInquiry, setSelectedInquiry] = useState<ContactInquiryRecord | null>(null)
  const [inquiryToDelete, setInquiryToDelete] = useState<ContactInquiryRecord | null>(null)

  const toggleInquiryReadMutation = useMutation({
    mutationFn: (id: number) => PageService.toggleInquiryRead(id),
    onSuccess: (updated) => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'inquiries'] })
      if (selectedInquiry?.id === updated.id) {
        setSelectedInquiry(updated)
      }
    },
  })

  const deleteInquiryMutation = useMutation({
    mutationFn: (id: number) => PageService.deleteInquiry(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'inquiries'] })
      setSelectedInquiry(null)
    },
  })

  // Pages derived state
  const pages = pagesQuery.data ?? []
  const filteredPages = useMemo(
    () =>
      pages.filter(
        (p) =>
          p.title.toLowerCase().includes(search.toLowerCase()) ||
          p.slug.toLowerCase().includes(search.toLowerCase()) ||
          (p.metaDescription ?? '').toLowerCase().includes(search.toLowerCase())
      ),
    [pages, search]
  )
  const publishedCount = pages.filter((p) => p.isPublished).length
  const draftCount = pages.length - publishedCount

  // Inquiries derived state
  const inquiries = inquiriesQuery.data ?? []
  const unreadInquiriesCount = inquiries.filter((inq) => !inq.isRead).length
  const filteredInquiries = useMemo(
    () =>
      inquiries.filter((inq) => {
        const query = search.toLowerCase()
        return (
          inq.name.toLowerCase().includes(query) ||
          inq.email.toLowerCase().includes(query) ||
          inq.subject.toLowerCase().includes(query) ||
          (inq.orderId ?? '').toLowerCase().includes(query) ||
          inq.message.toLowerCase().includes(query)
        )
      }),
    [inquiries, search]
  )

  const handleOpenAddPageModal = () => {
    setEditingPage(null)
    setPageModalOpen(true)
  }

  const handleOpenEditPageModal = (page: CmsPageListItem) => {
    setEditingPage(page)
    setPageModalOpen(true)
  }

  const handlePageModalSubmit = async (payload: Partial<CmsPage>) => {
    if (editingPage) {
      await updatePageMutation.mutateAsync({ id: editingPage.id, data: payload })
    } else {
      await createPageMutation.mutateAsync(payload)
    }
  }

  const handleDeletePageConfirm = async () => {
    if (!pageToDelete) return
    await deletePageMutation.mutateAsync(pageToDelete.id)
    setPageToDelete(null)
  }

  const handleDeleteInquiryConfirm = async () => {
    if (!inquiryToDelete) return
    await deleteInquiryMutation.mutateAsync(inquiryToDelete.id)
    setInquiryToDelete(null)
  }

  const handleOpenInquiry = (inquiry: ContactInquiryRecord) => {
    setSelectedInquiry(inquiry)
    // Automatically mark read if unread when opened
    if (!inquiry.isRead) {
      toggleInquiryReadMutation.mutate(inquiry.id)
    }
  }

  return (
    <div className="space-y-8">
      {/* Top Heading & Action Row */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold uppercase tracking-[0.3em] text-[#937854] dark:text-[#c5a880]">
              Content & Inquiries Studio
            </span>
          </div>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100 sm:text-3xl">
            {activeTab === 'pages' ? 'CMS Pages' : 'Customer Concierge Inquiries'}
          </h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {activeTab === 'pages'
              ? 'Manage dynamic policy, informational, and concierge pages shown across the storefront.'
              : 'Review and respond to messages submitted by customers through the Contact Concierge form.'}
          </p>
        </div>

        {activeTab === 'pages' && (
          <button
            type="button"
            onClick={handleOpenAddPageModal}
            className="flex items-center justify-center gap-2 rounded-full bg-slate-900 px-5 py-2.5 text-xs font-semibold uppercase tracking-wider text-white shadow-md transition hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-200"
          >
            <FilePlus size={16} />
            Create New Page
          </button>
        )}
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-3 border-b border-slate-200 pb-px dark:border-slate-800">
        <button
          type="button"
          onClick={() => {
            setActiveTab('pages')
            setSearch('')
          }}
          className={`relative pb-3 text-sm font-semibold transition ${
            activeTab === 'pages'
              ? 'text-slate-900 dark:text-white'
              : 'text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200'
          }`}
        >
          <div className="flex items-center gap-2">
            <FileText size={16} />
            <span>Pages & Policies</span>
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300">
              {pages.length}
            </span>
          </div>
          {activeTab === 'pages' && (
            <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#937854] dark:bg-[#c5a880]" />
          )}
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveTab('inquiries')
            setSearch('')
          }}
          className={`relative pb-3 text-sm font-semibold transition ${
            activeTab === 'inquiries'
              ? 'text-slate-900 dark:text-white'
              : 'text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200'
          }`}
        >
          <div className="flex items-center gap-2">
            <MessageSquare size={16} />
            <span>Customer Inquiries</span>
            {unreadInquiriesCount > 0 ? (
              <span className="rounded-full bg-emerald-600 px-2 py-0.5 text-xs font-bold text-white animate-pulse">
                {unreadInquiriesCount} new
              </span>
            ) : (
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                {inquiries.length}
              </span>
            )}
          </div>
          {activeTab === 'inquiries' && (
            <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#937854] dark:bg-[#c5a880]" />
          )}
        </button>
      </div>

      {/* Metrics Row */}
      {activeTab === 'pages' ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-950">
            <p className="text-xs font-medium uppercase tracking-wider text-slate-500">Total Pages</p>
            <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-slate-100">{pages.length}</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-950">
            <p className="text-xs font-medium uppercase tracking-wider text-emerald-600">Published</p>
            <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-slate-100">{publishedCount}</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-950">
            <p className="text-xs font-medium uppercase tracking-wider text-amber-600">Drafts / Hidden</p>
            <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-slate-100">{draftCount}</p>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-950">
            <p className="text-xs font-medium uppercase tracking-wider text-slate-500">Total Inquiries</p>
            <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-slate-100">{inquiries.length}</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-950">
            <p className="text-xs font-medium uppercase tracking-wider text-emerald-600">New / Unread</p>
            <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-slate-100">{unreadInquiriesCount}</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-950">
            <p className="text-xs font-medium uppercase tracking-wider text-slate-500">Resolved / Read</p>
            <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-slate-100">
              {inquiries.length - unreadInquiriesCount}
            </p>
          </div>
        </div>
      )}

      {/* Search Bar */}
      <div className="relative">
        <Search
          size={18}
          className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
        />
        <input
          type="text"
          placeholder={
            activeTab === 'pages'
              ? 'Search pages by title, slug, or description...'
              : 'Search inquiries by customer name, email, subject, or order ID...'
          }
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full rounded-2xl border border-slate-300 bg-white py-3 pl-11 pr-4 text-sm text-slate-900 outline-none transition focus:border-slate-400 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100"
        />
      </div>

      {/* TAB 1: Pages Table */}
      {activeTab === 'pages' && (
        <div className="rounded-3xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-950">
          {pagesQuery.isLoading ? (
            <div className="p-12">
              <LoadingState />
            </div>
          ) : null}

          {pagesQuery.isError ? (
            <div className="p-12">
              <StateView
                title="Could not load pages"
                description="Unable to connect to the pages API."
                actionLabel="Retry"
                onAction={() => void pagesQuery.refetch()}
                icon="error"
              />
            </div>
          ) : null}

          {!pagesQuery.isLoading && !pagesQuery.isError && filteredPages.length === 0 ? (
            <div className="p-12 text-center">
              <FileText size={40} className="mx-auto text-slate-300 dark:text-slate-700" />
              <h3 className="mt-3 text-base font-semibold text-slate-900 dark:text-slate-100">
                No pages found
              </h3>
              <p className="mt-1 text-xs text-slate-500">
                {search ? 'No pages matched your search filter.' : 'No CMS pages exist yet.'}
              </p>
            </div>
          ) : null}

          {!pagesQuery.isLoading && !pagesQuery.isError && filteredPages.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50/75 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-900/50">
                  <tr>
                    <th className="px-6 py-4">Page Title & Slug</th>
                    <th className="px-6 py-4">Status</th>
                    <th className="px-6 py-4">Last Modified</th>
                    <th className="px-6 py-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {filteredPages.map((page) => (
                    <tr
                      key={page.id}
                      className="transition hover:bg-slate-50/50 dark:hover:bg-slate-900/30"
                    >
                      <td className="px-6 py-4">
                        <div>
                          <p className="font-semibold text-slate-900 dark:text-slate-100">
                            {page.title}
                          </p>
                          <div className="mt-1 flex items-center gap-2 text-xs text-slate-500">
                            <code className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                              /{page.slug}
                            </code>
                            <a
                              href={`/${page.slug}`}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                              title="Preview on storefront"
                            >
                              <ExternalLink size={12} />
                              Preview
                            </a>
                          </div>
                        </div>
                      </td>

                      <td className="px-6 py-4">
                        {page.isPublished ? (
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400">
                            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                            Published
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-400">
                            <span className="h-1.5 w-1.5 rounded-full bg-slate-400" />
                            Draft / Hidden
                          </span>
                        )}
                      </td>

                      <td className="px-6 py-4 text-xs text-slate-500">
                        {new Date(page.updatedAt).toLocaleDateString('en-US', {
                          year: 'numeric',
                          month: 'short',
                          day: 'numeric',
                        })}
                      </td>

                      <td className="px-6 py-4 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => handleOpenEditPageModal(page)}
                            aria-label={`Edit ${page.title}`}
                            className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
                            title="Edit page content"
                          >
                            <Pencil size={14} />
                          </button>
                          <button
                            type="button"
                            onClick={() => setPageToDelete(page)}
                            aria-label={`Delete ${page.title}`}
                            className="flex h-8 w-8 items-center justify-center rounded-lg border border-red-200 text-red-600 transition hover:bg-red-50 dark:border-red-900/40 dark:hover:bg-red-950/40"
                            title="Delete page"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
        </div>
      )}

      {/* TAB 2: Customer Inquiries Table */}
      {activeTab === 'inquiries' && (
        <div className="rounded-3xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-950">
          {inquiriesQuery.isLoading ? (
            <div className="p-12">
              <LoadingState />
            </div>
          ) : null}

          {inquiriesQuery.isError ? (
            <div className="p-12">
              <StateView
                title="Could not load inquiries"
                description="Unable to connect to the customer inquiries API."
                actionLabel="Retry"
                onAction={() => void inquiriesQuery.refetch()}
                icon="error"
              />
            </div>
          ) : null}

          {!inquiriesQuery.isLoading && !inquiriesQuery.isError && filteredInquiries.length === 0 ? (
            <div className="p-12 text-center">
              <MessageSquare size={40} className="mx-auto text-slate-300 dark:text-slate-700" />
              <h3 className="mt-3 text-base font-semibold text-slate-900 dark:text-slate-100">
                No inquiries found
              </h3>
              <p className="mt-1 text-xs text-slate-500">
                {search ? 'No inquiries matched your filter.' : 'No customer messages have been received yet.'}
              </p>
            </div>
          ) : null}

          {!inquiriesQuery.isLoading && !inquiriesQuery.isError && filteredInquiries.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50/75 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-900/50">
                  <tr>
                    <th className="px-6 py-4">Customer</th>
                    <th className="px-6 py-4">Subject & Message</th>
                    <th className="px-6 py-4">Order Ref</th>
                    <th className="px-6 py-4">Date</th>
                    <th className="px-6 py-4">Status</th>
                    <th className="px-6 py-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {filteredInquiries.map((inquiry) => (
                    <tr
                      key={inquiry.id}
                      className={`cursor-pointer transition hover:bg-slate-50/75 dark:hover:bg-slate-900/40 ${
                        !inquiry.isRead ? 'bg-emerald-50/20 dark:bg-emerald-950/10' : ''
                      }`}
                      onClick={() => handleOpenInquiry(inquiry)}
                    >
                      <td className="px-6 py-4">
                        <div>
                          <p className={`font-semibold text-slate-900 dark:text-slate-100 ${!inquiry.isRead ? 'font-bold' : ''}`}>
                            {inquiry.name}
                          </p>
                          <p className="text-xs text-slate-500">{inquiry.email}</p>
                          {inquiry.phone && (
                            <p className="text-[11px] text-slate-400">{inquiry.phone}</p>
                          )}
                        </div>
                      </td>

                      <td className="px-6 py-4 max-w-xs sm:max-w-md">
                        <div>
                          <p className={`text-slate-900 dark:text-slate-100 ${!inquiry.isRead ? 'font-semibold' : 'font-medium'}`}>
                            {inquiry.subject}
                          </p>
                          <p className="mt-0.5 truncate text-xs text-slate-500">
                            {inquiry.message}
                          </p>
                        </div>
                      </td>

                      <td className="px-6 py-4 text-xs">
                        {inquiry.orderId ? (
                          <span className="inline-flex items-center gap-1 rounded bg-slate-100 px-2 py-0.5 font-mono text-[11px] text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                            <ShoppingBag size={11} className="text-[#937854]" />
                            {inquiry.orderId}
                          </span>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>

                      <td className="px-6 py-4 text-xs text-slate-500 whitespace-nowrap">
                        {new Date(inquiry.createdAt).toLocaleDateString('en-US', {
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </td>

                      <td className="px-6 py-4">
                        {!inquiry.isRead ? (
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400">
                            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                            Unread
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-400">
                            <CheckCircle2 size={12} className="text-slate-400" />
                            Read
                          </span>
                        )}
                      </td>

                      <td className="px-6 py-4 text-right" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => handleOpenInquiry(inquiry)}
                            aria-label={`View inquiry from ${inquiry.name}`}
                            className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
                            title="View inquiry"
                          >
                            <Eye size={14} />
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleInquiryReadMutation.mutate(inquiry.id)}
                            aria-label={inquiry.isRead ? 'Mark as unread' : 'Mark as read'}
                            className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition hover:bg-slate-100 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800"
                            title={inquiry.isRead ? 'Mark as unread' : 'Mark as read'}
                          >
                            <Check size={14} />
                          </button>
                          <button
                            type="button"
                            onClick={() => setInquiryToDelete(inquiry)}
                            aria-label={`Delete inquiry from ${inquiry.name}`}
                            className="flex h-8 w-8 items-center justify-center rounded-lg border border-red-200 text-red-600 transition hover:bg-red-50 dark:border-red-900/40 dark:hover:bg-red-950/40"
                            title="Delete inquiry"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
        </div>
      )}

      {/* CMS Page Edit / Create Modal */}
      <PageModal
        open={pageModalOpen}
        initialPage={editingPage}
        onClose={() => setPageModalOpen(false)}
        onSubmit={handlePageModalSubmit}
      />

      {/* Inquiry Detail Modal */}
      <InquiryDetailModal
        open={Boolean(selectedInquiry)}
        inquiry={selectedInquiry}
        onClose={() => setSelectedInquiry(null)}
        onToggleRead={(inq) => toggleInquiryReadMutation.mutate(inq.id)}
        onDelete={(inq) => {
          setSelectedInquiry(null)
          setInquiryToDelete(inq)
        }}
      />

      {/* Delete Page Confirmation Dialog */}
      <ConfirmDialog
        open={Boolean(pageToDelete)}
        title="Delete Page"
        description={`Are you sure you want to delete the "${pageToDelete?.title}" page? This will permanently remove it from the storefront.`}
        confirmLabel="Delete Page"
        variant="danger"
        onCancel={() => setPageToDelete(null)}
        onConfirm={() => void handleDeletePageConfirm()}
      />

      {/* Delete Inquiry Confirmation Dialog */}
      <ConfirmDialog
        open={Boolean(inquiryToDelete)}
        title="Delete Inquiry"
        description={`Are you sure you want to delete the inquiry from "${inquiryToDelete?.name}" regarding "${inquiryToDelete?.subject}"? This action cannot be undone.`}
        confirmLabel="Delete Inquiry"
        variant="danger"
        onCancel={() => setInquiryToDelete(null)}
        onConfirm={() => void handleDeleteInquiryConfirm()}
      />
    </div>
  )
}

export default AdminPagesPage
