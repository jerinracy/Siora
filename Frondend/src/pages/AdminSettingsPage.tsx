import { useAccountSettings, type SettingsTab } from '../hooks/useAccountSettings'

const tabs: { id: SettingsTab; label: string }[] = [
  { id: 'profile', label: 'Profile' },
  { id: 'security', label: 'Security' },
]

function StatusBanner({
  status,
}: {
  status: { type: 'success' | 'error'; message: string } | null
}) {
  if (!status) return null

  return (
    <div
      className={`mb-6 rounded-2xl border p-4 text-sm font-medium ${
        status.type === 'success'
          ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
          : 'border-red-200 bg-red-50 text-red-800'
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
    <main className="mx-auto max-w-container-max space-y-6">
      <section className="rounded-[32px] border border-slate-300 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-950">
        <div>
          <p className="text-sm uppercase tracking-[0.35em] text-slate-600 dark:text-slate-400">Settings</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-950 dark:text-slate-100">Admin settings</h1>
          <p className="mt-2 max-w-2xl text-sm text-slate-600 dark:text-slate-400">
            Manage your profile, security, and credentials in one place.
          </p>
        </div>
      </section>

      <section className="grid gap-4 lg:grid-cols-[220px_1fr]">
        {/* Sidebar */}
        <aside className="h-fit rounded-[32px] border border-slate-300 bg-white p-2.5 shadow-sm dark:border-slate-800 dark:bg-slate-950 sm:p-3">
          <div className="flex flex-row gap-2 overflow-x-auto pb-1 lg:flex-col lg:space-y-1.5 lg:gap-0 lg:pb-0 custom-scrollbar">
            {tabs.map((item) => {
              const isActive = activeTab === item.id

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`flex flex-1 items-center justify-center rounded-2xl px-4 py-3 text-center text-xs font-semibold uppercase tracking-[0.15em] transition-all duration-200 whitespace-nowrap sm:text-sm lg:justify-start lg:text-left ${
                    isActive
                      ? 'bg-slate-950 text-white shadow-md dark:bg-slate-100 dark:text-slate-950'
                      : 'text-slate-600 hover:bg-slate-200 hover:text-slate-950 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              )
            })}
          </div>
        </aside>

        {/* Content */}
        <section className="rounded-[32px] border border-slate-300 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-950">
          {activeTab === 'profile' ? (
            <form onSubmit={handleProfileSubmit}>
              <div className="mb-6 flex flex-col gap-4 border-b border-slate-300 pb-6 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800">
                <div>
                  <h2 className="text-lg font-semibold tracking-tight text-slate-950 dark:text-slate-100">Profile Details</h2>
                  <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                    Update your personal profile information for account identification.
                  </p>
                </div>
                <button
                  type="submit"
                  disabled={profileLoading}
                  className="inline-flex h-11 items-center justify-center rounded-3xl bg-slate-950 px-6 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:opacity-50 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-slate-200"
                >
                  {profileLoading ? 'Saving...' : 'Save Changes'}
                </button>
              </div>

              <StatusBanner status={profileStatus} />

              <div className="grid gap-6 md:grid-cols-2">
                <label className="block space-y-2">
                  <span className="text-xs font-semibold uppercase tracking-[0.15em] text-slate-600 dark:text-slate-400">Name</span>
                  <input
                    className="w-full rounded-2xl border border-slate-300 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-slate-400 focus:bg-white dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100 dark:focus:border-slate-600 dark:focus:bg-slate-900"
                    value={profile.name}
                    onChange={(e) => setProfile((p) => ({ ...p, name: e.target.value }))}
                  />
                </label>
                <label className="block space-y-2">
                  <span className="text-xs font-semibold uppercase tracking-[0.15em] text-slate-600 dark:text-slate-400">Email</span>
                  <input
                    className="w-full cursor-not-allowed rounded-2xl border border-slate-300 bg-slate-100 px-4 py-3 text-sm text-slate-600 outline-none dark:border-slate-800 dark:bg-slate-800 dark:text-slate-400"
                    value={profile.email}
                    readOnly
                  />
                </label>
                <label className="block space-y-2 md:col-span-2">
                  <span className="text-xs font-semibold uppercase tracking-[0.15em] text-slate-600 dark:text-slate-400">Phone</span>
                  <input
                    className="w-full rounded-2xl border border-slate-300 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-slate-400 focus:bg-white dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100 dark:focus:border-slate-600 dark:focus:bg-slate-900"
                    value={profile.phone || ''}
                    onChange={(e) => setProfile((p) => ({ ...p, phone: e.target.value }))}
                    placeholder="+8801700000000"
                  />
                </label>
              </div>
            </form>
          ) : (
            <form onSubmit={handlePasswordSubmit}>
              <div className="mb-6 flex flex-col gap-4 border-b border-slate-300 pb-6 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800">
                <div>
                  <h2 className="text-lg font-semibold tracking-tight text-slate-950 dark:text-slate-100">Security</h2>
                  <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                    Keep your account secure with a strong password and routine updates.
                  </p>
                </div>
                <button
                  type="submit"
                  disabled={passwordLoading}
                  className="inline-flex h-11 items-center justify-center rounded-3xl bg-slate-950 px-6 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:opacity-50 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-slate-200"
                >
                  {passwordLoading ? 'Updating...' : 'Update Password'}
                </button>
              </div>

              <StatusBanner status={passwordStatus} />

              <div className="grid gap-6">
                <label className="block space-y-2">
                  <span className="text-xs font-semibold uppercase tracking-[0.15em] text-slate-600 dark:text-slate-400">Current Password</span>
                  <input
                    type="password"
                    required
                    value={passwordState.currentPassword}
                    onChange={(e) => setPasswordState((s) => ({ ...s, currentPassword: e.target.value }))}
                    className="w-full rounded-2xl border border-slate-300 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-slate-400 focus:bg-white dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100 dark:focus:border-slate-600 dark:focus:bg-slate-900"
                  />
                </label>
                <label className="block space-y-2">
                  <span className="text-xs font-semibold uppercase tracking-[0.15em] text-slate-600 dark:text-slate-400">New Password</span>
                  <input
                    type="password"
                    required
                    value={passwordState.newPassword}
                    onChange={(e) => setPasswordState((s) => ({ ...s, newPassword: e.target.value }))}
                    className="w-full rounded-2xl border border-slate-300 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-slate-400 focus:bg-white dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100 dark:focus:border-slate-600 dark:focus:bg-slate-900"
                  />
                </label>
                <label className="block space-y-2">
                  <span className="text-xs font-semibold uppercase tracking-[0.15em] text-slate-600 dark:text-slate-400">Confirm Password</span>
                  <input
                    type="password"
                    required
                    value={passwordState.confirmPassword}
                    onChange={(e) => setPasswordState((s) => ({ ...s, confirmPassword: e.target.value }))}
                    className="w-full rounded-2xl border border-slate-300 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-slate-400 focus:bg-white dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100 dark:focus:border-slate-600 dark:focus:bg-slate-900"
                  />
                </label>
              </div>
            </form>
          )}
        </section>
      </section>
    </main>
  )
}