import { useMemo, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import {
  CheckCircle2,
  ExternalLink,
  Eye,
  FilePlus,
  FileText,
  MessageSquare,
  Pencil,
  Search,
  ShoppingBag,
  Trash2,
  Globe,
  Send,
} from 'lucide-react'
import { PageService } from '../api/services/PageService'
import { InquiryDetailModal } from '../components/admin/InquiryDetailModal'
import { PageModal } from '../components/admin/PageModal'
import { LoadingState, StateView } from '../components/common/StateView'
import { ConfirmDialog } from '../components/ui/ConfirmDialog'
import { useApiQuery } from '../hooks/useApiQuery'
import { AdminPageHeader } from '../components/admin/AdminPageHeader'
import { AdminStatCard } from '../components/admin/AdminStatCard'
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
    if (!inquiry.isRead) {
      toggleInquiryReadMutation.mutate(inquiry.id)
    }
  }

  return (
    <div className="space-y-4">
      {/* Top Heading */}
      <AdminPageHeader title="Pages & Content">
        {activeTab === 'pages' && (
          <button
            type="button"
            onClick={handleOpenAddPageModal}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs transition hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-slate-200"
          >
            <FilePlus size={14} />
            Create Page
          </button>
        )}
      </AdminPageHeader>

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200/80 pb-px dark:border-slate-800">
        <button
          type="button"
          onClick={() => {
            setActiveTab('pages')
            setSearch('')
          }}
          className={`relative pb-2.5 text-xs font-semibold transition ${
            activeTab === 'pages'
              ? 'text-slate-900 dark:text-white'
              : 'text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200'
          }`}
        >
          <div className="flex items-center gap-1.5">
            <FileText size={14} />
            <span>Pages & Policies</span>
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300">
              {pages.length}
            </span>
          </div>
          {activeTab === 'pages' && (
            <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-slate-900 dark:bg-slate-100" />
          )}
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveTab('inquiries')
            setSearch('')
          }}
          className={`relative pb-2.5 text-xs font-semibold transition ${
            activeTab === 'inquiries'
              ? 'text-slate-900 dark:text-white'
              : 'text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200'
          }`}
        >
          <div className="flex items-center gap-1.5">
            <MessageSquare size={14} />
            <span>Customer Inquiries</span>
            {unreadInquiriesCount > 0 ? (
              <span className="rounded-full bg-emerald-600 px-1.5 py-0.2 text-[10px] font-bold text-white animate-pulse">
                {unreadInquiriesCount} new
              </span>
            ) : (
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                {inquiries.length}
              </span>
            )}
          </div>
          {activeTab === 'inquiries' && (
            <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-slate-900 dark:bg-slate-100" />
          )}
        </button>
      </div>

      {/* KPI Stat Cards */}
      {activeTab === 'pages' ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <AdminStatCard
            label="Total Pages"
            value={pages.length}
            variant="purple"
            icon={<Globe />}
          />
          <AdminStatCard
            label="Published Pages"
            value={publishedCount}
            variant="green"
            icon={<CheckCircle2 />}
          />
          <AdminStatCard
            label="Drafts / Hidden"
            value={draftCount}
            variant="peach"
            icon={<FileText />}
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <AdminStatCard
            label="Total Inquiries"
            value={inquiries.length}
            variant="blue"
            icon={<MessageSquare />}
          />
          <AdminStatCard
            label="New / Unread"
            value={unreadInquiriesCount}
            variant="peach"
            icon={<Send />}
          />
          <AdminStatCard
            label="Resolved / Read"
            value={inquiries.length - unreadInquiriesCount}
            variant="green"
            icon={<CheckCircle2 />}
          />
        </div>
      )}

      {/* Search Input Bar */}
      <div className="relative">
        <Search
          size={14}
          className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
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
          className="w-full rounded-lg border border-slate-200/80 bg-white py-2 pl-9 pr-3 text-xs text-slate-900 shadow-2xs outline-none transition focus:border-slate-400 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100"
        />
      </div>

      {/* TAB 1: Pages Table */}
      {activeTab === 'pages' && (
        <div className="rounded-xl border border-slate-200/80 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
          {pagesQuery.isLoading ? (
            <div className="p-8">
              <LoadingState />
            </div>
          ) : null}

          {pagesQuery.isError ? (
            <div className="p-8">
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
            <div className="p-8 text-center">
              <FileText size={32} className="mx-auto text-slate-300 dark:text-slate-700" />
              <h3 className="mt-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                No pages found
              </h3>
              <p className="mt-0.5 text-xs text-slate-500">
                {search ? 'No pages matched your search filter.' : 'No CMS pages exist yet.'}
              </p>
            </div>
          ) : null}

          {!pagesQuery.isLoading && !pagesQuery.isError && filteredPages.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-100 bg-slate-50/75 text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-900/50">
                  <tr>
                    <th className="px-3.5 py-2.5">Page Title & Slug</th>
                    <th className="px-3.5 py-2.5">Status</th>
                    <th className="px-3.5 py-2.5">Last Modified</th>
                    <th className="px-3.5 py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                  {filteredPages.map((page) => (
                    <tr
                      key={page.id}
                      className="transition hover:bg-slate-50/50 dark:hover:bg-slate-800/30"
                    >
                      <td className="px-3.5 py-2.5">
                        <div>
                          <p className="font-semibold text-slate-900 dark:text-slate-100">
                            {page.title}
                          </p>
                          <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-slate-500">
                            <code className="rounded bg-slate-100 px-1 py-0.2 text-[10px] text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                              /{page.slug}
                            </code>
                            <a
                              href={`/${page.slug}`}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-0.5 text-[10px] text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                              title="Preview on storefront"
                            >
                              <ExternalLink size={10} />
                              Preview
                            </a>
                          </div>
                        </div>
                      </td>

                      <td className="px-3.5 py-2.5">
                        {page.isPublished ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400">
                            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                            Published
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-400">
                            <span className="h-1.5 w-1.5 rounded-full bg-slate-400" />
                            Draft
                          </span>
                        )}
                      </td>

                      <td className="px-3.5 py-2.5 text-[11px] text-slate-500">
                        {new Date(page.updatedAt).toLocaleDateString('en-US', {
                          year: 'numeric',
                          month: 'short',
                          day: 'numeric',
                        })}
                      </td>

                      <td className="px-3.5 py-2.5 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleOpenEditPageModal(page)}
                            aria-label={`Edit ${page.title}`}
                            className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 shadow-2xs transition hover:bg-slate-50 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-white"
                            title="Edit page content"
                          >
                            <Pencil size={13} />
                          </button>
                          <button
                            type="button"
                            onClick={() => setPageToDelete(page)}
                            aria-label={`Delete ${page.title}`}
                            className="flex h-7 w-7 items-center justify-center rounded-lg border border-red-200 bg-red-50/50 text-red-600 shadow-2xs transition hover:bg-red-100/50 dark:border-red-900/40 dark:bg-red-950/20 dark:hover:bg-red-950/40"
                            title="Delete page"
                          >
                            <Trash2 size={13} />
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
        <div className="rounded-xl border border-slate-200/80 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
          {inquiriesQuery.isLoading ? (
            <div className="p-8">
              <LoadingState />
            </div>
          ) : null}

          {inquiriesQuery.isError ? (
            <div className="p-8">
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
            <div className="p-8 text-center">
              <MessageSquare size={32} className="mx-auto text-slate-300 dark:text-slate-700" />
              <h3 className="mt-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                No inquiries found
              </h3>
              <p className="mt-0.5 text-xs text-slate-500">
                {search ? 'No inquiries matched your filter.' : 'No customer messages have been received yet.'}
              </p>
            </div>
          ) : null}

          {!inquiriesQuery.isLoading && !inquiriesQuery.isError && filteredInquiries.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-100 bg-slate-50/75 text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-900/50">
                  <tr>
                    <th className="px-3.5 py-2.5">Customer</th>
                    <th className="px-3.5 py-2.5">Subject & Message</th>
                    <th className="px-3.5 py-2.5">Order Ref</th>
                    <th className="px-3.5 py-2.5">Date</th>
                    <th className="px-3.5 py-2.5">Status</th>
                    <th className="px-3.5 py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                  {filteredInquiries.map((inquiry) => (
                    <tr
                      key={inquiry.id}
                      className={`cursor-pointer transition hover:bg-slate-50/75 dark:hover:bg-slate-800/40 ${
                        !inquiry.isRead ? 'bg-emerald-50/20 dark:bg-emerald-950/10' : ''
                      }`}
                      onClick={() => handleOpenInquiry(inquiry)}
                    >
                      <td className="px-3.5 py-2.5">
                        <div>
                          <p className={`font-semibold text-slate-900 dark:text-slate-100 ${!inquiry.isRead ? 'font-bold' : ''}`}>
                            {inquiry.name}
                          </p>
                          <p className="text-[11px] text-slate-500">{inquiry.email}</p>
                          {inquiry.phone && (
                            <p className="text-[10px] text-slate-400">{inquiry.phone}</p>
                          )}
                        </div>
                      </td>

                      <td className="px-3.5 py-2.5 max-w-xs sm:max-w-md">
                        <div>
                          <p className={`text-slate-900 dark:text-slate-100 ${!inquiry.isRead ? 'font-semibold' : 'font-medium'}`}>
                            {inquiry.subject}
                          </p>
                          <p className="mt-0.5 truncate text-[11px] text-slate-500">
                            {inquiry.message}
                          </p>
                        </div>
                      </td>

                      <td className="px-3.5 py-2.5 text-xs">
                        {inquiry.orderId ? (
                          <span className="inline-flex items-center gap-1 rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                            <ShoppingBag size={10} className="text-slate-500" />
                            {inquiry.orderId}
                          </span>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>

                      <td className="px-3.5 py-2.5 text-[11px] text-slate-500 whitespace-nowrap">
                        {new Date(inquiry.createdAt).toLocaleDateString('en-US', {
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </td>

                      <td className="px-3.5 py-2.5">
                        {!inquiry.isRead ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400">
                            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                            Unread
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-400">
                            <CheckCircle2 size={11} className="text-slate-400" />
                            Read
                          </span>
                        )}
                      </td>

                      <td className="px-3.5 py-2.5 text-right" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleOpenInquiry(inquiry)}
                            aria-label={`View inquiry from ${inquiry.name}`}
                            className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 shadow-2xs transition hover:bg-slate-50 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-white"
                            title="View inquiry details"
                          >
                            <Eye size={13} />
                          </button>
                          <button
                            type="button"
                            onClick={() => setInquiryToDelete(inquiry)}
                            aria-label={`Delete inquiry from ${inquiry.name}`}
                            className="flex h-7 w-7 items-center justify-center rounded-lg border border-red-200 bg-red-50/50 text-red-600 shadow-2xs transition hover:bg-red-100/50 dark:border-red-900/40 dark:bg-red-950/20 dark:hover:bg-red-950/40"
                            title="Delete inquiry"
                          >
                            <Trash2 size={13} />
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

      {/* Page Modal */}
      <PageModal
        open={pageModalOpen}
        initialPage={editingPage}
        onClose={() => {
          setPageModalOpen(false)
          setEditingPage(null)
        }}
        onSubmit={handlePageModalSubmit}
      />

      {/* Inquiry Detail Modal */}
      <InquiryDetailModal
        inquiry={selectedInquiry}
        open={selectedInquiry !== null}
        onClose={() => setSelectedInquiry(null)}
        onToggleRead={(inquiry) => toggleInquiryReadMutation.mutate(inquiry.id)}
        onDelete={(inquiry) => setInquiryToDelete(inquiry)}
      />

      {/* Delete Page Confirmation */}
      <ConfirmDialog
        open={pageToDelete !== null}
        title="Delete Page?"
        description={`Are you sure you want to delete "${pageToDelete?.title}"? This page will no longer be visible on your storefront.`}
        confirmLabel="Delete Page"
        variant="danger"
        onCancel={() => setPageToDelete(null)}
        onConfirm={() => void handleDeletePageConfirm()}
      />

      {/* Delete Inquiry Confirmation */}
      <ConfirmDialog
        open={inquiryToDelete !== null}
        title="Delete Inquiry?"
        description={`Are you sure you want to delete the message from "${inquiryToDelete?.name}"?`}
        confirmLabel="Delete Message"
        variant="danger"
        onCancel={() => setInquiryToDelete(null)}
        onConfirm={() => void handleDeleteInquiryConfirm()}
      />
    </div>
  )
}
