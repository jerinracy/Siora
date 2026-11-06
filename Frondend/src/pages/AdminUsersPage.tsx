import { FormEvent, useMemo, useState } from 'react'
import {
  CheckCircle2,
  Pencil,
  Power,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react'
import { ConfirmDialog } from '../components/ui/ConfirmDialog'
import { LoadingState, StateView } from '../components/common/StateView'
import { Badge } from '../components/ui/Badge'
import { useApiQuery } from '../hooks/useApiQuery'
import { AdminUserService, AdminAccountPayload } from '../api/services/AdminUserService'
import { AdminAccount } from '../api/mappers'
import { AdminPageHeader } from '../components/admin/AdminPageHeader'
import { AdminStatCard } from '../components/admin/AdminStatCard'

interface AdminFormState {
  first_name: string
  last_name: string
  email: string
  password: string
  phone: string
  is_active: boolean
}

const emptyForm: AdminFormState = {
  first_name: '',
  last_name: '',
  email: '',
  password: '',
  phone: '',
  is_active: true,
}

export function AdminUsersPage() {
  const adminsQuery = useApiQuery({
    queryKey: ['superadmin', 'admins'],
    queryFn: () => AdminUserService.getAll(),
  })
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<AdminAccount | null>(null)
  const [form, setForm] = useState<AdminFormState>(emptyForm)
  const [formError, setFormError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [pendingDelete, setPendingDelete] = useState<AdminAccount | null>(null)

  const title = useMemo(() => (editing ? 'Edit Admin' : 'Create Admin'), [editing])

  function openCreate() {
    setEditing(null)
    setForm(emptyForm)
    setFormError(null)
    setFormOpen(true)
  }

  function openEdit(admin: AdminAccount) {
    setEditing(admin)
    setForm({
      first_name: admin.firstName,
      last_name: admin.lastName,
      email: admin.email,
      password: '',
      phone: admin.phone,
      is_active: admin.isActive,
    })
    setFormError(null)
    setFormOpen(true)
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setSaving(true)
    setFormError(null)
    try {
      const payload: AdminAccountPayload = {
        first_name: form.first_name.trim(),
        last_name: form.last_name.trim(),
        email: form.email.trim().toLowerCase(),
        phone: form.phone.trim() || null,
        is_active: form.is_active,
      }
      if (form.password) payload.password = form.password

      if (editing) {
        await AdminUserService.update(editing.id, payload)
      } else {
        if (!payload.password) {
          setFormError('Password is required for new admins.')
          setSaving(false)
          return
        }
        await AdminUserService.create(payload)
      }
      setFormOpen(false)
      await adminsQuery.refetch()
    } catch {
      setFormError('Unable to save admin. Check the details and try again.')
    } finally {
      setSaving(false)
    }
  }

  async function toggleActive(admin: AdminAccount) {
    await AdminUserService.update(admin.id, { is_active: !admin.isActive })
    await adminsQuery.refetch()
  }

  async function confirmDelete() {
    if (!pendingDelete) return
    await AdminUserService.delete(pendingDelete.id)
    setPendingDelete(null)
    await adminsQuery.refetch()
  }

  if (adminsQuery.isLoading) {
    return <LoadingState />
  }

  if (adminsQuery.isError) {
    return (
      <StateView
        title="Could not load admins"
        description="Unable to load admin accounts from the API."
        actionLabel="Retry"
        onAction={() => void adminsQuery.refetch()}
        icon="error"
      />
    )
  }

  const admins = adminsQuery.data ?? []

  return (
    <div className="mx-auto flex max-w-container-max flex-col gap-4 pb-8">
      {/* ── Page Header (Clean, no hint text) ─────────────────────────────── */}
      <AdminPageHeader eyebrow="Access Control" title="Admins">
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-slate-200"
        >
          <UserPlus size={15} />
          <span>Create Admin</span>
        </button>
      </AdminPageHeader>

      {/* ── Prominent KPI Cards ───────────────────────────────────────────── */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <AdminStatCard
          label="Total Admins"
          value={admins.length}
          variant="purple"
          icon={<ShieldCheck />}
        />
        <AdminStatCard
          label="Active Accounts"
          value={admins.filter((a) => a.isActive).length}
          variant="green"
          icon={<CheckCircle2 />}
        />
        <AdminStatCard
          label="Inactive"
          value={admins.filter((a) => !a.isActive).length}
          variant="slate"
          icon={<ShieldAlert />}
        />
      </div>

      {/* ── Admins Data Table ─────────────────────────────────────────────── */}
      <div className="overflow-hidden rounded-xl border border-slate-200/80 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/60 text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-500">
                <th className="px-4 py-3 font-semibold">Name</th>
                <th className="px-4 py-3 font-semibold">Email</th>
                <th className="px-4 py-3 font-semibold">Phone</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
              {admins.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-slate-500">
                    No admin accounts found
                  </td>
                </tr>
              ) : (
                admins.map((admin) => (
                  <tr
                    key={String(admin.id)}
                    className="group transition-colors hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                  >
                    <td className="px-4 py-2.5">
                      <div className="flex items-center gap-2">
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-100 text-[10px] font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                          {admin.name?.[0] || 'A'}
                        </span>
                        <span className="font-semibold text-slate-900 transition-colors group-hover:text-champagne-gold dark:text-slate-100">
                          {admin.name}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-2.5 text-slate-600 dark:text-slate-300">
                      {admin.email}
                    </td>
                    <td className="px-4 py-2.5 text-slate-600 dark:text-slate-300">
                      {admin.phone || '—'}
                    </td>
                    <td className="px-4 py-2.5">
                      <Badge
                        variant={admin.isActive ? 'success' : 'default'}
                        className="px-2 py-0.5 text-[9px] tracking-wider"
                      >
                        {admin.isActive ? 'Active' : 'Inactive'}
                      </Badge>
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEdit(admin)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200/90 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 shadow-2xs transition hover:border-champagne-gold hover:text-champagne-gold dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-champagne-gold dark:hover:text-amber-400"
                        >
                          <Pencil size={11} />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void toggleActive(admin)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200/90 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
                        >
                          <Power size={11} />
                          <span>{admin.isActive ? 'Deactivate' : 'Activate'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setPendingDelete(admin)}
                          className="inline-flex items-center gap-1 rounded-lg border border-red-200/80 bg-white px-2.5 py-1 text-xs font-semibold text-red-600 shadow-2xs transition hover:bg-red-50 dark:border-red-900/50 dark:bg-slate-900 dark:text-red-400 dark:hover:bg-red-950/30"
                        >
                          <Trash2 size={11} />
                          <span>Delete</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ── Admin Edit / Create Dialog ───────────────────────────────────── */}
      {formOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <button
            type="button"
            aria-label="Close dialog"
            className="absolute inset-0 bg-slate-900/50 backdrop-blur-xs"
            onClick={() => setFormOpen(false)}
          />
          <form
            onSubmit={(event) => void handleSubmit(event)}
            className="relative w-full max-w-md max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">{title}</h2>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X size={16} />
              </button>
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <label className="block text-xs">
                <span className="mb-1 block font-medium text-slate-600 dark:text-slate-400">First name</span>
                <input
                  className="w-full rounded-lg border border-slate-200 bg-slate-50/80 px-3 py-1.5 text-xs text-slate-900 outline-none focus:border-champagne-gold dark:border-slate-800 dark:bg-slate-800 dark:text-slate-100"
                  value={form.first_name}
                  onChange={(event) => setForm((current) => ({ ...current, first_name: event.target.value }))}
                  required
                />
              </label>
              <label className="block text-xs">
                <span className="mb-1 block font-medium text-slate-600 dark:text-slate-400">Last name</span>
                <input
                  className="w-full rounded-lg border border-slate-200 bg-slate-50/80 px-3 py-1.5 text-xs text-slate-900 outline-none focus:border-champagne-gold dark:border-slate-800 dark:bg-slate-800 dark:text-slate-100"
                  value={form.last_name}
                  onChange={(event) => setForm((current) => ({ ...current, last_name: event.target.value }))}
                  required
                />
              </label>
              <label className="block text-xs sm:col-span-2">
                <span className="mb-1 block font-medium text-slate-600 dark:text-slate-400">Email address</span>
                <input
                  type="email"
                  className="w-full rounded-lg border border-slate-200 bg-slate-50/80 px-3 py-1.5 text-xs text-slate-900 outline-none focus:border-champagne-gold dark:border-slate-800 dark:bg-slate-800 dark:text-slate-100"
                  value={form.email}
                  onChange={(event) => setForm((current) => ({ ...current, email: event.target.value }))}
                  required
                />
              </label>
              <label className="block text-xs sm:col-span-2">
                <span className="mb-1 block font-medium text-slate-600 dark:text-slate-400">
                  {editing ? 'New password (leave blank to keep current)' : 'Password'}
                </span>
                <input
                  type="password"
                  className="w-full rounded-lg border border-slate-200 bg-slate-50/80 px-3 py-1.5 text-xs text-slate-900 outline-none focus:border-champagne-gold dark:border-slate-800 dark:bg-slate-800 dark:text-slate-100"
                  value={form.password}
                  onChange={(event) => setForm((current) => ({ ...current, password: event.target.value }))}
                  minLength={editing ? undefined : 8}
                />
              </label>
              <label className="block text-xs sm:col-span-2">
                <span className="mb-1 block font-medium text-slate-600 dark:text-slate-400">Phone</span>
                <input
                  className="w-full rounded-lg border border-slate-200 bg-slate-50/80 px-3 py-1.5 text-xs text-slate-900 outline-none focus:border-champagne-gold dark:border-slate-800 dark:bg-slate-800 dark:text-slate-100"
                  value={form.phone}
                  onChange={(event) => setForm((current) => ({ ...current, phone: event.target.value }))}
                />
              </label>
              <label className="flex items-center gap-2 text-xs sm:col-span-2 pt-1">
                <input
                  type="checkbox"
                  className="rounded border-slate-300"
                  checked={form.is_active}
                  onChange={(event) => setForm((current) => ({ ...current, is_active: event.target.checked }))}
                />
                <span className="font-medium text-slate-700 dark:text-slate-300">Active account</span>
              </label>
            </div>

            {formError ? <p className="mt-3 text-xs text-red-600">{formError}</p> : null}

            <div className="mt-5 flex justify-end gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs hover:bg-slate-800 disabled:opacity-50 dark:bg-slate-100 dark:text-slate-950"
              >
                {saving ? 'Saving...' : 'Save'}
              </button>
            </div>
          </form>
        </div>
      ) : null}

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="Delete admin"
        description={`This will permanently delete ${pendingDelete?.email ?? 'this admin'} from the database.`}
        confirmLabel="Delete"
        variant="danger"
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => void confirmDelete()}
      />
    </div>
  )
}
