import { useEffect, useState, type Dispatch, type FormEvent, type SetStateAction } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { AccountService, type AccountProfile } from '../api/services/AccountService'

export type SettingsTab = 'profile' | 'security' | 'addressBook'

/**
 * Menu entries in the settings sidebar.
 *
 * `history` is a route rather than an in-page tab - it has its own pages under
 * /settings/history - so it is listed separately and rendered as a link.
 */
export const SETTINGS_TABS: { id: SettingsTab; label: string }[] = [
  { id: 'profile', label: 'Profile' },
  { id: 'security', label: 'Security' },
  { id: 'addressBook', label: 'Address Book' },
]

export const HISTORY_MENU_ID = 'history'

export type StatusMessage = { type: 'success' | 'error'; message: string }

export interface AccountSettingsState {
  activeTab: SettingsTab
  setActiveTab: (tab: SettingsTab) => void
  profile: AccountProfile
  setProfile: Dispatch<SetStateAction<AccountProfile>>
  profileLoading: boolean
  profileStatus: StatusMessage | null
  handleProfileSubmit: (e: FormEvent) => Promise<void>
  passwordState: {
    currentPassword: string
    newPassword: string
    confirmPassword: string
  }
  setPasswordState: Dispatch<
    SetStateAction<{
      currentPassword: string
      newPassword: string
      confirmPassword: string
    }>
  >
  passwordLoading: boolean
  passwordStatus: StatusMessage | null
  handlePasswordSubmit: (e: FormEvent) => Promise<void>
}

export function useAccountSettings(): AccountSettingsState {
  const { user } = useAuth()
  const [searchParams] = useSearchParams()

  // The tab can be linked to (`/settings?tab=addressBook`) so the history pages
  // can hand a menu choice back to this page without losing it on navigation.
  const requestedTab = searchParams.get('tab')
  const initialTab = SETTINGS_TABS.some((item) => item.id === requestedTab)
    ? (requestedTab as SettingsTab)
    : 'profile'

  const [activeTab, setActiveTab] = useState<SettingsTab>(initialTab)

  const [profile, setProfile] = useState<AccountProfile>({
    name: user?.name ?? '',
    email: user?.email ?? '',
    phone: '',
  })
  const [profileLoading, setProfileLoading] = useState(false)
  const [profileStatus, setProfileStatus] = useState<StatusMessage | null>(null)

  const [passwordState, setPasswordState] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  })
  const [passwordLoading, setPasswordLoading] = useState(false)
  const [passwordStatus, setPasswordStatus] = useState<StatusMessage | null>(null)

  useEffect(() => {
    let isMounted = true
    AccountService.get()
      .then((data) => {
        if (isMounted) {
          setProfile({
            name: data.name || user?.name || '',
            email: data.email || user?.email || '',
            phone: data.phone || '',
          })
        }
      })
      .catch(() => {
        // Fallback to auth user
      })
    return () => {
      isMounted = false
    }
  }, [user])

  const handleProfileSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setProfileStatus(null)
    setProfileLoading(true)

    try {
      const updated = await AccountService.update({
        name: profile.name,
        phone: profile.phone,
      })
      setProfile(updated)
      setProfileStatus({ type: 'success', message: 'Profile updated successfully.' })
    } catch {
      setProfileStatus({ type: 'error', message: 'Failed to update profile. Please try again.' })
    } finally {
      setProfileLoading(false)
    }
  }

  const handlePasswordSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setPasswordStatus(null)

    if (passwordState.newPassword !== passwordState.confirmPassword) {
      setPasswordStatus({ type: 'error', message: 'New password and confirmation do not match.' })
      return
    }
    if (passwordState.newPassword.length < 8) {
      setPasswordStatus({ type: 'error', message: 'New password must be at least 8 characters long.' })
      return
    }

    setPasswordLoading(true)
    try {
      await AccountService.updatePassword({
        currentPassword: passwordState.currentPassword,
        newPassword: passwordState.newPassword,
      })
      setPasswordState({ currentPassword: '', newPassword: '', confirmPassword: '' })
      setPasswordStatus({ type: 'success', message: 'Password changed successfully.' })
    } catch {
      setPasswordStatus({ type: 'error', message: 'Current password is incorrect or update failed.' })
    } finally {
      setPasswordLoading(false)
    }
  }

  return {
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
  }
}