/**
 * Address selection rules for checkout, kept pure so they can be tested
 * without rendering the page.
 *
 * The rules are deliberately conservative: an address is only chosen for the
 * customer when the choice is unambiguous. With several saved addresses and no
 * default, nothing is selected and the customer is asked to pick.
 */

import type { ID, SavedAddress } from '../types/models'

export function resolveSelectedAddress(
  addresses: SavedAddress[],
  chosenAddressId?: ID | null,
): SavedAddress | null {
  if (addresses.length === 0) return null

  const chosen = addresses.find(
    (address) => String(address.id) === String(chosenAddressId ?? ''),
  )
  if (chosen) return chosen

  const preferred = addresses.find((address) => address.isDefault)
  if (preferred) return preferred

  // A single saved address is always unambiguous.
  return addresses.length === 1 ? addresses[0] : null
}
