import { useEffect, useState } from 'react'
import { ADMIN_SIDEBAR_COLLAPSED_KEY } from '../constants/storage'

function readStoredCollapsed(): boolean {
  try {
    return localStorage.getItem(ADMIN_SIDEBAR_COLLAPSED_KEY) === 'true'
  } catch {
    return false
  }
}

function storeCollapsed(isCollapsed: boolean) {
  try {
    localStorage.setItem(ADMIN_SIDEBAR_COLLAPSED_KEY, String(isCollapsed))
  } catch {
    // Ignore storage failures; the choice still applies for this session.
  }
}

/**
 * Collapsed state for the admin sidebar rail. Stored so the layout comes back
 * the way the admin left it.
 */
export function useAdminSidebar() {
  const [collapsed, setCollapsed] = useState(readStoredCollapsed)

  useEffect(() => {
    storeCollapsed(collapsed)
  }, [collapsed])

  const toggleCollapsed = () => setCollapsed((current) => !current)

  return { collapsed, toggleCollapsed }
}