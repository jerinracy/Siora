import { useCallback, useEffect, useState } from 'react'
import { AddressService } from '../api/services/AddressService'
import { DeliveryChargeService } from '../api/services/DeliveryChargeService'
import { useAuth } from '../context/AuthContext'
import { DeliveryCharges, ID, SavedAddress } from '../types/models'
import { extractCartError } from '../utils/cartPurchase'

export interface AddressBookState {
  addresses: SavedAddress[]
  loading: boolean
  loadError: string | null
  charges: DeliveryCharges | null
  chargesError: string | null
  pendingId: ID | null
  confirmDeleteId: ID | null
  setConfirmDeleteId: (id: ID | null) => void
  setAddresses: (addresses: SavedAddress[]) => void
  refresh: () => Promise<void>
  setDefault: (address: SavedAddress) => Promise<boolean>
  /** Resolves true when the address was actually removed. */
  remove: (address: SavedAddress) => Promise<boolean>
}

/**
 * Loads the signed-in user's address book plus the admin delivery charges.
 *
 * Everything is React state: adding, editing, deleting or defaulting an address
 * updates this list in place, so no page reload is involved. It holds no form
 * state - the Settings page renders its form inline and the checkout renders a
 * modal, each owning its own fields and validation.
 */
export function useAddressBook(enabled: boolean = true): AddressBookState {
  const { isAuthenticated } = useAuth()
  const [addresses, setAddresses] = useState<SavedAddress[]>([])
  const [loading, setLoading] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [charges, setCharges] = useState<DeliveryCharges | null>(null)
  const [chargesError, setChargesError] = useState<string | null>(null)
  const [pendingId, setPendingId] = useState<ID | null>(null)
  const [confirmDeleteId, setConfirmDeleteId] = useState<ID | null>(null)

  const sortAddresses = useCallback((list: SavedAddress[]) => {
    return [...list].sort((a, b) => {
      if (a.isDefault !== b.isDefault) return a.isDefault ? -1 : 1
      return Number(a.id) - Number(b.id)
    })
  }, [])

  const refresh = useCallback(async () => {
    if (!enabled || !isAuthenticated) return
    setLoading(true)
    setLoadError(null)
    try {
      setAddresses(sortAddresses(await AddressService.getAll()))
    } catch (error) {
      setLoadError(extractCartError(error, 'Could not load your addresses.'))
    } finally {
      setLoading(false)
    }
  }, [enabled, isAuthenticated, sortAddresses])

  const loadCharges = useCallback(async () => {
    if (!enabled) return
    try {
      setCharges(await DeliveryChargeService.get())
      setChargesError(null)
    } catch (error) {
      setCharges(null)
      setChargesError(
        extractCartError(error, 'Delivery charges are unavailable right now.'),
      )
    }
  }, [enabled])

  useEffect(() => {
    // Deferred like the cart provider's initial load, so the first paint is not
    // interrupted by the address request.
    queueMicrotask(() => {
      void refresh()
      void loadCharges()
    })
  }, [refresh, loadCharges])

  const setDefault = useCallback(async (address: SavedAddress): Promise<boolean> => {
    setPendingId(address.id)
    try {
      const updated = await AddressService.setDefault(address.id)
      setAddresses((current) =>
        sortAddresses(
          current.map((item) =>
            item.id === updated.id ? updated : { ...item, isDefault: false },
          ),
        ),
      )
      setLoadError(null)
      return true
    } catch (error) {
      setLoadError(extractCartError(error, 'Could not update the default address.'))
      return false
    } finally {
      setPendingId(null)
    }
  }, [sortAddresses])

  const remove = useCallback(async (address: SavedAddress): Promise<boolean> => {
    setPendingId(address.id)
    try {
      await AddressService.delete(address.id)
      setAddresses((current) =>
        sortAddresses(current.filter((item) => item.id !== address.id)),
      )
      setConfirmDeleteId(null)
      setLoadError(null)
      return true
    } catch (error) {
      setLoadError(extractCartError(error, 'Could not delete the address.'))
      return false
    } finally {
      setPendingId(null)
    }
  }, [sortAddresses])

  return {
    addresses,
    loading,
    loadError,
    charges,
    chargesError,
    pendingId,
    confirmDeleteId,
    setConfirmDeleteId,
    setAddresses: (next: SavedAddress[]) => setAddresses(sortAddresses(next)),
    refresh,
    setDefault,
    remove,
  }
}