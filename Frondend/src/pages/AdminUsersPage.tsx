import { FormEvent, useMemo, useState } from 'react'
import { ConfirmDialog } from '../components/ui/ConfirmDialog'
import { LoadingState, StateView } from '../components/common/StateView'
import { useApiQuery } from '../hooks/useApiQuery'
import { AdminUserService, AdminAccountPayload } from '../api/services/AdminUserService'
import { AdminAccount } from '../api/mappers'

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

  const title = useMemo(() => (editing ? 'Edit admin' : 'Create admin'), [editing])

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
    <main className="mx-auto max-w-container-max px-4 pb-12 pt-8 sm:px-6 lg:px-8">
      <section className="rounded-[32px] border border-slate-300 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-950">
        <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-3xl font-semibold tracking-tight text-slate-950 dark:text-slate-100">Admins</h1>
            <p className="mt-2 max-w-2xl text-sm text-slate-600 dark:text-slate-400">
              SuperAdmin-only management of database admin accounts. SuperAdmin credentials stay in the server environment, not in PostgreSQL.
            </p>
          </div>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex h-11 items-center justify-center rounded-3xl bg-slate-950 px-5 text-sm font-semibold text-white transition hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-white"
          >
            Create Admin
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-300 text-left text-sm dark:divide-slate-800">
            <thead className="bg-slate-50 text-slate-600 dark:bg-slate-900 dark:text-slate-400">
              <tr>
                <th className="px-4 py-3 font-semibold uppercase tracking-[0.18em]">Name</th>
                <th className="px-4 py-3 font-semibold uppercase tracking-[0.18em]">Email</th>
                <th className="px-4 py-3 font-semibold uppercase tracking-[0.18em]">Status</th>
                <th className="px-4 py-3 text-right font-semibold uppercase tracking-[0.18em]">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-300 dark:divide-slate-800">
              {admins.map((admin) => (
                <tr key={String(admin.id)} className="bg-white transition-colors hover:bg-slate-50 dark:bg-slate-950 dark:hover:bg-slate-900">
                  <td className="whitespace-nowrap px-4 py-4 font-medium text-slate-950 dark:text-slate-100">{admin.name}</td>
                  <td className="px-4 py-4 text-slate-600 dark:text-slate-300">{admin.email}</td>
                  <td className="px-4 py-4 text-slate-600 dark:text-slate-300">{admin.isActive ? 'Active' : 'Inactive'}</td>
                  <td className="px-4 py-4">
                    <div className="flex justify-end gap-2">
                      <button type="button" onClick={() => openEdit(admin)} className="rounded-2xl px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-200 dark:text-slate-200 dark:hover:bg-slate-800">
                        Edit
                      </button>
                      <button type="button" onClick={() => void toggleActive(admin)} className="rounded-2xl px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-200 dark:text-slate-200 dark:hover:bg-slate-800">
                        {admin.isActive ? 'Deactivate' : 'Activate'}
                      </button>
                      <button type="button" onClick={() => setPendingDelete(admin)} className="rounded-2xl px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/20">
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {formOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <button type="button" aria-label="Close dialog" className="absolute inset-0 bg-slate-900/50" onClick={() => setFormOpen(false)} />
          <form
            onSubmit={(event) => void handleSubmit(event)}
            className="relative w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-[32px] border border-slate-300 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-950"
          >
            <h2 className="text-2xl font-semibold text-slate-950 dark:text-slate-100">{title}</h2>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <label className="block text-sm">
                <span className="mb-2 block text-slate-600">First name</span>
                <input className="w-full rounded-2xl border border-slate-300 bg-white px-3 py-2 dark:border-slate-800 dark:bg-slate-900" value={form.first_name} onChange={(event) => setForm((current) => ({ ...current, first_name: event.target.value }))} required />
              </label>
              <label className="block text-sm">
                <span className="mb-2 block text-slate-600">Last name</span>
                <input className="w-full rounded-2xl border border-slate-300 bg-white px-3 py-2 dark:border-slate-800 dark:bg-slate-900" value={form.last_name} onChange={(event) => setForm((current) => ({ ...current, last_name: event.target.value }))} required />
              </label>
              <label className="block text-sm sm:col-span-2">
                <span className="mb-2 block text-slate-600">Email</span>
                <input type="email" className="w-full rounded-2xl border border-slate-300 bg-white px-3 py-2 dark:border-slate-800 dark:bg-slate-900" value={form.email} onChange={(event) => setForm((current) => ({ ...current, email: event.target.value }))} required />
              </label>
              <label className="block text-sm sm:col-span-2">
                <span className="mb-2 block text-slate-600">{editing ? 'New password (optional)' : 'Password'}</span>
                <input type="password" className="w-full rounded-2xl border border-slate-300 bg-white px-3 py-2 dark:border-slate-800 dark:bg-slate-900" value={form.password} onChange={(event) => setForm((current) => ({ ...current, password: event.target.value }))} minLength={editing ? undefined : 8} />
              </label>
              <label className="block text-sm sm:col-span-2">
                <span className="mb-2 block text-slate-600">Phone</span>
                <input className="w-full rounded-2xl border border-slate-300 bg-white px-3 py-2 dark:border-slate-800 dark:bg-slate-900" value={form.phone} onChange={(event) => setForm((current) => ({ ...current, phone: event.target.value }))} />
              </label>
              <label className="flex items-center gap-3 text-sm sm:col-span-2">
                <input type="checkbox" checked={form.is_active} onChange={(event) => setForm((current) => ({ ...current, is_active: event.target.checked }))} />
                Active
              </label>
            </div>
            {formError ? <p className="mt-4 text-sm text-red-600">{formError}</p> : null}
            <div className="mt-6 flex justify-end gap-3">
              <button type="button" onClick={() => setFormOpen(false)} className="rounded-3xl border border-slate-300 px-4 py-2 text-sm font-semibold">
                Cancel
              </button>
              <button type="submit" disabled={saving} className="rounded-3xl bg-slate-950 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50 dark:bg-slate-100 dark:text-slate-950">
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
    </main>
  )
}
