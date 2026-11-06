import { Shield, User, KeyRound, CheckCircle2 } from 'lucide-react'
import { useAccountSettings, type SettingsTab } from '../hooks/useAccountSettings'
import { AdminPageHeader } from '../components/admin/AdminPageHeader'
import { AdminStatCard } from '../components/admin/AdminStatCard'

const tabs: { id: SettingsTab; label: string; icon: typeof User }[] = [
  { id: 'profile', label: 'Profile', icon: User },
  { id: 'security', label: 'Security', icon: KeyRound },
]

function StatusBanner({
  status,
}: {
  status: { type: 'success' | 'error'; message: string } | null
}) {
  if (!status) return null

  return (
    <div
      className={`mb-4 rounded-lg border p-3 text-xs font-medium ${
        status.type === 'success'
          ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-300'
          : 'border-red-200 bg-red-50 text-red-800 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300'
      }`}
    >
      {status.message}
    </div>
  )
}

export function AdminSettingsPage() {
  const {
    activeTab,
    setActiveTab,
    profile,
    setProfile,
    profileLoading,
    profileStatus,
    handleProfileSubmit,
    passwordState,
    setPasswordState,
    passwordLoading,
    passwordStatus,
    handlePasswordSubmit,
  } = useAccountSettings()

  return (
    <div className="space-y-4">
      {/* Top Header */}
      <AdminPageHeader title="Account Settings" />

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <AdminStatCard
          label="Account Name"
          value={profile.name || 'Admin'}
          variant="purple"
          icon={<User />}
        />
        <AdminStatCard
          label="Registered Email"
          value={profile.email || 'admin@siora.com'}
          variant="blue"
          icon={<Shield />}
        />
        <AdminStatCard
          label="Security Status"
          value="Encrypted & Active"
          variant="green"
          icon={<CheckCircle2 />}
        />
      </div>

      {/* Main Settings Body */}
      <div className="grid gap-4 md:grid-cols-[180px_1fr]">
        {/* Navigation Sidebar */}
        <aside className="rounded-xl border border-slate-200/80 bg-white p-2 shadow-xs dark:border-slate-800 dark:bg-slate-900 h-fit">
          <nav className="flex flex-row gap-1 md:flex-col">
            {tabs.map((item) => {
              const isActive = activeTab === item.id
              const Icon = item.icon

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`flex flex-1 items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold transition ${
                    isActive
                      ? 'bg-slate-900 text-white shadow-2xs dark:bg-slate-100 dark:text-slate-950'
                      : 'text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white'
                  }`}
                >
                  <Icon size={14} />
                  <span>{item.label}</span>
                </button>
              )
            })}
          </nav>
        </aside>

        {/* Content Panel */}
        <section className="rounded-xl border border-slate-200/80 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900 sm:p-5">
          {activeTab === 'profile' ? (
            <form onSubmit={handleProfileSubmit}>
              <div className="mb-4 flex flex-col gap-2 border-b border-slate-100 pb-3 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800">
                <div>
                  <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">Profile Details</h2>
                </div>
                <button
                  type="submit"
                  disabled={profileLoading}
                  className="inline-flex items-center justify-center rounded-lg bg-slate-900 px-4 py-1.5 text-xs font-semibold text-white shadow-xs transition hover:bg-slate-800 disabled:opacity-50 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-slate-200"
                >
                  {profileLoading ? 'Saving...' : 'Save Changes'}
                </button>
              </div>

              <StatusBanner status={profileStatus} />

              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">Name</label>
                  <input
                    className="w-full rounded-lg border border-slate-200/80 bg-white px-3 py-2 text-xs text-slate-900 shadow-2xs outline-none transition focus:border-slate-400 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100"
                    value={profile.name}
                    onChange={(e) => setProfile((p) => ({ ...p, name: e.target.value }))}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">Email (Read Only)</label>
                  <input
                    className="w-full cursor-not-allowed rounded-lg border border-slate-200 bg-slate-100 px-3 py-2 text-xs text-slate-500 outline-none dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-400"
                    value={profile.email}
                    readOnly
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">Phone</label>
                  <input
                    className="w-full rounded-lg border border-slate-200/80 bg-white px-3 py-2 text-xs text-slate-900 shadow-2xs outline-none transition focus:border-slate-400 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100"
                    value={profile.phone || ''}
                    onChange={(e) => setProfile((p) => ({ ...p, phone: e.target.value }))}
                    placeholder="+8801700000000"
                  />
                </div>
              </div>
            </form>
          ) : (
            <form onSubmit={handlePasswordSubmit}>
              <div className="mb-4 flex flex-col gap-2 border-b border-slate-100 pb-3 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800">
                <div>
                  <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">Security & Password</h2>
                </div>
                <button
                  type="submit"
                  disabled={passwordLoading}
                  className="inline-flex items-center justify-center rounded-lg bg-slate-900 px-4 py-1.5 text-xs font-semibold text-white shadow-xs transition hover:bg-slate-800 disabled:opacity-50 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-slate-200"
                >
                  {passwordLoading ? 'Updating...' : 'Update Password'}
                </button>
              </div>

              <StatusBanner status={passwordStatus} />

              <div className="grid gap-3.5 max-w-md">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">Current Password</label>
                  <input
                    type="password"
                    required
                    value={passwordState.currentPassword}
                    onChange={(e) => setPasswordState((s) => ({ ...s, currentPassword: e.target.value }))}
                    className="w-full rounded-lg border border-slate-200/80 bg-white px-3 py-2 text-xs text-slate-900 shadow-2xs outline-none transition focus:border-slate-400 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">New Password</label>
                  <input
                    type="password"
                    required
                    value={passwordState.newPassword}
                    onChange={(e) => setPasswordState((s) => ({ ...s, newPassword: e.target.value }))}
                    className="w-full rounded-lg border border-slate-200/80 bg-white px-3 py-2 text-xs text-slate-900 shadow-2xs outline-none transition focus:border-slate-400 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">Confirm New Password</label>
                  <input
                    type="password"
                    required
                    value={passwordState.confirmPassword}
                    onChange={(e) => setPasswordState((s) => ({ ...s, confirmPassword: e.target.value }))}
                    className="w-full rounded-lg border border-slate-200/80 bg-white px-3 py-2 text-xs text-slate-900 shadow-2xs outline-none transition focus:border-slate-400 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>
              </div>
            </form>
          )}
        </section>
      </div>
    </div>
  )
}
