/**
 * Address form tests, run with Node's built-in test runner:
 *
 *   node --test --experimental-strip-types src/utils/addressForm.test.ts
 *
 * The form has no delivery-area field (the backend derives the zone from the
 * district) and the district must belong to the chosen division.
 */

import assert from 'node:assert/strict'
import { test } from 'node:test'

import {
  EMPTY_ADDRESS_FORM,
  districtsFor,
  formatAddressLocality,
  toAddressInput,
  validateAddressForm,
  valuesFromAddress,
  type AddressFormValues,
  type DivisionOption,
} from './addressForm.ts'

const divisions: DivisionOption[] = [
  { name: 'Dhaka', districts: ['Dhaka', 'Gazipur', 'Narayanganj', 'Tangail'] },
  { name: 'Rajshahi', districts: ['Bogura', 'Naogaon', 'Pabna'] },
]

function form(overrides: Partial<AddressFormValues> = {}): AddressFormValues {
  return {
    ...EMPTY_ADDRESS_FORM,
    fullName: 'Ayesha Rahman',
    phone: '01712345678',
    addressLine: 'House 12, Road 5',
    postalCode: '1205',
    ...overrides,
  }
}

test('a complete address has no errors', () => {
  const errors = validateAddressForm(
    form({ division: 'Dhaka', district: 'Dhaka' }),
    divisions,
  )
  assert.deepEqual(errors, {})
})

test('the form carries no delivery area field', () => {
  assert.equal('deliveryArea' in EMPTY_ADDRESS_FORM, false)
  assert.equal('city' in EMPTY_ADDRESS_FORM, false)

  const payload = toAddressInput(form({ division: 'Dhaka', district: 'Dhaka' }))
  assert.equal('delivery_area' in payload, false)
  assert.equal('city' in payload, false)
})

test('every required field is validated', () => {
  const errors = validateAddressForm(EMPTY_ADDRESS_FORM, divisions)

  assert.ok(errors.fullName)
  assert.ok(errors.phone)
  assert.ok(errors.addressLine)
  assert.ok(errors.division)
  assert.ok(errors.district)
  assert.ok(errors.postalCode)
})

test('phone numbers are checked', () => {
  assert.ok(validateAddressForm(form({ phone: '12345' }), divisions).phone)
  assert.equal(validateAddressForm(form({ phone: '+880 1712 345 678' }), divisions).phone, undefined)
})

test('a district cannot be chosen before a division', () => {
  const errors = validateAddressForm(form({ district: 'Dhaka' }), divisions)
  assert.equal(errors.division, 'Select a division.')
  assert.equal(errors.district, 'Select a division first.')
})

test('a district from another division is rejected', () => {
  const errors = validateAddressForm(
    form({ division: 'Rajshahi', district: 'Gazipur' }),
    divisions,
  )
  assert.equal(errors.district, 'Select a district in the chosen division.')
})

test('the district list follows the division', () => {
  assert.deepEqual(districtsFor(divisions, 'Dhaka'), [
    'Dhaka',
    'Gazipur',
    'Narayanganj',
    'Tangail',
  ])
  assert.deepEqual(districtsFor(divisions, 'Rajshahi'), ['Bogura', 'Naogaon', 'Pabna'])
  assert.deepEqual(districtsFor(divisions, ''), [])
  assert.deepEqual(districtsFor(divisions, 'Nowhere'), [])
})

test('the address input trims text and carries every field', () => {
  const payload = toAddressInput(
    form({
      fullName: '  Ayesha Rahman  ',
      addressLine: ' House 12, Road 5 ',
      postalCode: ' 1205 ',
      division: 'Dhaka',
      district: 'Gazipur',
    }),
  )

  assert.deepEqual(payload, {
    fullName: 'Ayesha Rahman',
    phone: '01712345678',
    addressLine: 'House 12, Road 5',
    division: 'Dhaka',
    district: 'Gazipur',
    postalCode: '1205',
    isDefault: false,
  })
})

test('the address input keeps camelCase keys for the API mapper', () => {
  // `AddressService` passes this object to `mapSavedAddressPayload`, which reads
  // camelCase and emits snake_case. Emitting snake_case here as well would drop
  // every differently-spelled field and the API would answer 422.
  const payload = toAddressInput(form({ division: 'Dhaka', district: 'Dhaka' }))

  assert.deepEqual(Object.keys(payload).sort(), [
    'addressLine',
    'district',
    'division',
    'fullName',
    'isDefault',
    'phone',
    'postalCode',
  ])

  for (const key of Object.keys(payload)) {
    assert.equal(
      key.includes('_'),
      false,
      `${key} must not be snake_case before the mapper`,
    )
  }
})

test('an address maps back into form values', () => {
  const values = valuesFromAddress({
    id: 1,
    fullName: 'Ayesha Rahman',
    phone: '01712345678',
    addressLine: 'House 12, Road 5',
    city: 'Gazipur',
    division: 'Dhaka',
    district: 'Gazipur',
    postalCode: '1212',
    deliveryArea: 'outside_dhaka',
    isDefault: true,
  })

  assert.equal(values.division, 'Dhaka')
  assert.equal(values.district, 'Gazipur')
  assert.equal(values.isDefault, true)
})

test('a pre-district address still loads without division values', () => {
  const values = valuesFromAddress({
    id: 2,
    fullName: 'Legacy Customer',
    phone: '01700000000',
    addressLine: 'House 12, Road 5',
    city: 'Gulshan',
    division: null,
    district: null,
    postalCode: '1205',
    deliveryArea: 'outside_dhaka',
    isDefault: false,
  })

  assert.equal(values.division, '')
  assert.equal(values.district, '')
  assert.equal(formatAddressLocality({
    id: 2,
    fullName: 'Legacy Customer',
    phone: '01700000000',
    addressLine: 'House 12, Road 5',
    city: 'Gulshan',
    division: null,
    district: null,
    postalCode: '1205',
    deliveryArea: 'outside_dhaka',
    isDefault: false,
  }), 'Gulshan')
})

test('locality reads district then division', () => {
  assert.equal(formatAddressLocality({
    id: 3,
    fullName: 'Ayesha Rahman',
    phone: '01712345678',
    addressLine: 'House 12',
    city: 'Dhaka',
    division: 'Dhaka',
    district: 'Dhaka',
    postalCode: '1205',
    deliveryArea: 'inside_dhaka',
    isDefault: false,
  }), 'Dhaka District, Dhaka Division')
})