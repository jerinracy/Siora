import { AccountSettingsShell } from '../components/common/AccountSettingsShell'
import { AddressBookSection } from '../components/common/AddressBookSection'
import { Button } from '../components/ui/Button'
import { useAccountSettings } from '../hooks/useAccountSettings'

export function AccountSettingsPage() {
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
    <AccountSettingsShell
      activeSection={activeTab}
      onSelectTab={setActiveTab}
      title="Account Settings"
      description="Manage your profile, security, and access settings in one place."
    >
      {activeTab === 'addressBook' ? (
        <AddressBookSection />
      ) : activeTab === 'profile' ? (
            <form onSubmit={handleProfileSubmit}>
              <div className="mb-6 flex flex-col gap-4 border-b border-outline-variant/30 pb-6 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="font-headline-md text-xl font-semibold tracking-tight text-onyx-black md:text-2xl">Profile Details</h2>
                  <p className="mt-1 text-sm text-on-surface-variant">Update your personal profile information for account identification.</p>
                </div>
                <Button
                  type="submit"
                  disabled={profileLoading}
                  className="h-11 rounded-full border border-[#d8d3c8] bg-onyx-black px-6 text-xs font-medium uppercase tracking-[0.2em] text-pure-white transition-colors duration-300 hover:bg-champagne-gold"
                >
                  {profileLoading ? 'Saving...' : 'Save Changes'}
                </Button>
              </div>

              {profileStatus ? (
                <div
                  className={`mb-6 rounded-2xl border p-4 text-sm font-medium ${
                    profileStatus.type === 'success'
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                      : 'border-red-200 bg-red-50 text-red-800'
                  }`}
                >
                  {profileStatus.message}
                </div>
              ) : null}

              <div className="grid gap-6 md:grid-cols-2">
                <label className="block space-y-2">
                  <span className="text-xs font-medium uppercase tracking-[0.2em] text-on-surface-variant">Name</span>
                  <input
                    className="w-full rounded-xl border border-[#d8d3c8] bg-ivory-cream px-4 py-3 text-onyx-black outline-none transition focus:border-champagne-gold focus:ring-1 focus:ring-champagne-gold"
                    value={profile.name}
                    onChange={(e) => setProfile((p) => ({ ...p, name: e.target.value }))}
                  />
                </label>
                <label className="block space-y-2">
                  <span className="text-xs font-medium uppercase tracking-[0.2em] text-on-surface-variant">Email</span>
                  <input
                    className="w-full rounded-xl border border-[#d8d3c8] bg-surface-container-low px-4 py-3 text-stone-500 outline-none"
                    value={profile.email}
                    readOnly
                  />
                </label>
                <label className="block space-y-2 md:col-span-2">
                  <span className="text-xs font-medium uppercase tracking-[0.2em] text-on-surface-variant">Phone</span>
                  <input
                    className="w-full rounded-xl border border-[#d8d3c8] bg-ivory-cream px-4 py-3 text-onyx-black outline-none transition focus:border-champagne-gold focus:ring-1 focus:ring-champagne-gold"
                    value={profile.phone || ''}
                    onChange={(e) => setProfile((p) => ({ ...p, phone: e.target.value }))}
                    placeholder="+8801700000000"
                  />
                </label>
              </div>
            </form>
          ) : (
            <form onSubmit={handlePasswordSubmit}>
              <div className="mb-6 flex flex-col gap-4 border-b border-outline-variant/30 pb-6 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="font-headline-md text-xl font-semibold tracking-tight text-onyx-black md:text-2xl">Security</h2>
                  <p className="mt-1 text-sm text-on-surface-variant">Keep your account secure with a strong password and routine updates.</p>
                </div>
                <Button
                  type="submit"
                  disabled={passwordLoading}
                  className="h-11 rounded-full border border-[#d8d3c8] bg-onyx-black px-6 text-xs font-medium uppercase tracking-[0.2em] text-pure-white transition-colors duration-300 hover:bg-champagne-gold"
                >
                  {passwordLoading ? 'Updating...' : 'Update Password'}
                </Button>
              </div>

              {passwordStatus ? (
                <div
                  className={`mb-6 rounded-2xl border p-4 text-sm font-medium ${
                    passwordStatus.type === 'success'
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                      : 'border-red-200 bg-red-50 text-red-800'
                  }`}
                >
                  {passwordStatus.message}
                </div>
              ) : null}

              <div className="grid gap-6">
                <label className="block space-y-2">
                  <span className="text-xs font-medium uppercase tracking-[0.2em] text-on-surface-variant">Current Password</span>
                  <input
                    type="password"
                    required
                    value={passwordState.currentPassword}
                    onChange={(e) => setPasswordState((s) => ({ ...s, currentPassword: e.target.value }))}
                    className="w-full rounded-xl border border-[#d8d3c8] bg-ivory-cream px-4 py-3 text-onyx-black outline-none transition focus:border-champagne-gold focus:ring-1 focus:ring-champagne-gold"
                  />
                </label>
                <label className="block space-y-2">
                  <span className="text-xs font-medium uppercase tracking-[0.2em] text-on-surface-variant">New Password</span>
                  <input
                    type="password"
                    required
                    value={passwordState.newPassword}
                    onChange={(e) => setPasswordState((s) => ({ ...s, newPassword: e.target.value }))}
                    className="w-full rounded-xl border border-[#d8d3c8] bg-ivory-cream px-4 py-3 text-onyx-black outline-none transition focus:border-champagne-gold focus:ring-1 focus:ring-champagne-gold"
                  />
                </label>
                <label className="block space-y-2">
                  <span className="text-xs font-medium uppercase tracking-[0.2em] text-on-surface-variant">Confirm Password</span>
                  <input
                    type="password"
                    required
                    value={passwordState.confirmPassword}
                    onChange={(e) => setPasswordState((s) => ({ ...s, confirmPassword: e.target.value }))}
                    className="w-full rounded-xl border border-[#d8d3c8] bg-ivory-cream px-4 py-3 text-onyx-black outline-none transition focus:border-champagne-gold focus:ring-1 focus:ring-champagne-gold"
                  />
                </label>
              </div>
            </form>
          )}
    </AccountSettingsShell>
  )
}
