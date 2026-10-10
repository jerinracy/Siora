/**
 * Address form state and validation, shared by the Settings inline form and the
 * checkout modal so both behave identically.
 *
 * The form never asks for a delivery area: the backend derives the zone from the
 * district, so the customer cannot quote themselves a cheaper delivery.
 */

import type { SavedAddress, SavedAddressInput } from '../types/models'

export interface DivisionOption {
  name: string
  districts: string[]
}

export interface AddressFormValues {
  fullName: string
  phone: string
  addressLine: string
  division: string
  district: string
  postalCode: string
  isDefault: boolean
}

export type AddressFormErrors = Partial<Record<keyof AddressFormValues, string>>

export const EMPTY_ADDRESS_FORM: AddressFormValues = {
  fullName: '',
  phone: '',
  addressLine: '',
  division: '',
  district: '',
  postalCode: '',
  isDefault: false,
}

const PHONE_PATTERN = /^(?:\+?88)?0?1[3-9]\d{8}$/

export function valuesFromAddress(address: SavedAddress): AddressFormValues {
  return {
    fullName: address.fullName,
    phone: address.phone,
    addressLine: address.addressLine,
    division: address.division ?? '',
    district: address.district ?? '',
    postalCode: address.postalCode,
    isDefault: address.isDefault,
  }
}

export function districtsFor(
  divisions: DivisionOption[],
  division: string,
): string[] {
  if (!division) return []
  return divisions.find((item) => item.name === division)?.districts ?? []
}

export function validateAddressForm(
  values: AddressFormValues,
  divisions: DivisionOption[],
): AddressFormErrors {
  const errors: AddressFormErrors = {}

  if (values.fullName.trim().length < 2) errors.fullName = 'Enter the recipient name.'

  const digits = values.phone.replace(/[\s-]/g, '')
  if (!PHONE_PATTERN.test(digits)) {
    errors.phone = 'Enter a valid Bangladeshi phone number.'
  }

  if (values.addressLine.trim().length < 5) {
    errors.addressLine = 'Enter the street address.'
  }

  const division = divisions.find((item) => item.name === values.division)
  if (!division) {
    errors.division = 'Select a division.'
  }

  if (!values.district) {
    errors.district = 'Select a district.'
  } else if (division && !division.districts.includes(values.district)) {
    // Catches a district left over from a previous division.
    errors.district = 'Select a district in the chosen division.'
  } else if (!division) {
    errors.district = 'Select a division first.'
  }

  if (values.postalCode.trim().length < 2) errors.postalCode = 'Enter the postal code.'

  return errors
}

/**
 * Normalised address input for `AddressService`.
 *
 * The keys stay camelCase on purpose: `AddressService` hands them to
 * `mapSavedAddressPayload`, which is the single place that converts them to the
 * API's snake_case. Returning snake_case here too would double-map the payload
 * and silently drop every field whose spelling differs - which is exactly the
 * bug that made checkout posts fail validation.
 */
export function toAddressInput(values: AddressFormValues): SavedAddressInput {
  return {
    fullName: values.fullName.trim(),
    phone: values.phone.trim(),
    addressLine: values.addressLine.trim(),
    division: values.division,
    district: values.district,
    postalCode: values.postalCode.trim(),
    isDefault: values.isDefault,
  }
}

/** "Dhaka District, Dhaka Division", with a fallback for pre-district rows. */
export function formatAddressLocality(address: SavedAddress): string {
  if (address.district && address.division) {
    return `${address.district} District, ${address.division} Division`
  }
  if (address.district) return `${address.district} District`
  return address.city ?? ''
}