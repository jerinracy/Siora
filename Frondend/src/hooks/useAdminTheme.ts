import { useCallback, useEffect, useState } from 'react'
import { ADMIN_THEME_KEY } from '../constants/storage'

function readStoredTheme(): boolean {
  try {
    return localStorage.getItem(ADMIN_THEME_KEY) === 'dark'
  } catch {
    return false
  }
}

function storeTheme(isDark: boolean) {
  try {
    localStorage.setItem(ADMIN_THEME_KEY, isDark ? 'dark' : 'light')
  } catch {
    // Ignore storage failures; the theme still applies for this session.
  }
}

export function applyAdminTheme(isDark: boolean) {
  document.documentElement.classList.toggle('dark', isDark)
}

/**
 * Admin light/dark switch.
 *
 * Tailwind runs in `darkMode: 'class'`, so the choice is a class on <html>.
 * It is stored so it survives reloads and page changes, and it is stripped from
 * <html> on unmount so the storefront never inherits the admin theme.
 */
export function useAdminTheme() {
  const [isDark, setIsDark] = useState(readStoredTheme)

  useEffect(() => {
    applyAdminTheme(isDark)
    storeTheme(isDark)

    return () => {
      applyAdminTheme(false)
    }
  }, [isDark])

  const toggleTheme = useCallback(() => setIsDark((current) => !current), [])

  return { isDark, toggleTheme }
}