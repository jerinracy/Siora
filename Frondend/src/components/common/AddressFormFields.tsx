import { DivisionOption } from '../../types/models'
import {
  AddressFormErrors,
  AddressFormValues,
  districtsFor,
} from '../../utils/addressForm'
import { MaterialIcon } from '../ui/MaterialIcon'

export const ADDRESS_INPUT_CLASS =
  'w-full rounded-xl border border-stone-200 bg-pure-white px-4 py-3 text-sm text-stone-900 outline-none transition placeholder:text-stone-400 focus:border-champagne-gold focus:ring-1 focus:ring-champagne-gold disabled:cursor-not-allowed disabled:bg-surface-container-low disabled:text-stone-500'

export const ADDRESS_LABEL_CLASS =
  'mb-2 block font-label-sm text-label-sm uppercase tracking-widest text-on-surface-variant'

const selectClass = `${ADDRESS_INPUT_CLASS} appearance-none bg-[length:16px] bg-[right_1rem_center] bg-no-repeat pr-10`

interface AddressFormFieldsProps {
  values: AddressFormValues
  errors: AddressFormErrors
  divisions: DivisionOption[]
  onChange: (patch: Partial<AddressFormValues>) => void
  /** Shows the "default address" checkbox; hidden while creating the only address. */
  showDefaultOption?: boolean
  disabled?: boolean
  divisionsError?: string | null
  onRetryDivisions?: () => void
}

/**
 * The address fields, shared by the Settings inline form and the checkout modal.
 *
 * The district list is always driven by the selected division, and changing the
 * division clears the district so a stale pairing can never be submitted.
 * There is deliberately no delivery-area control here.
 */
export function AddressFormFields({
  values,
  errors,
  divisions,
  onChange,
  showDefaultOption = true,
  disabled = false,
  divisionsError = null,
  onRetryDivisions,
}: AddressFormFieldsProps) {
  const availableDistricts = districtsFor(divisions, values.division)

  const handleDivisionChange = (division: string) => {
    // A district from the previous division is not valid for the new one.
    onChange({ division, district: '' })
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {divisionsError ? (
        <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          <span>{divisionsError}</span>
          {onRetryDivisions ? (
            <button
              type="button"
              className="font-semibold underline underline-offset-4"
              onClick={onRetryDivisions}
            >
              Retry
            </button>
          ) : null}
        </div>
      ) : null}

      <label className="block sm:col-span-2">
        <span className={ADDRESS_LABEL_CLASS}>Full name</span>
        <input
          className={ADDRESS_INPUT_CLASS}
          autoComplete="name"
          disabled={disabled}
          value={values.fullName}
          onChange={(event) => onChange({ fullName: event.target.value })}
        />
        {errors.fullName ? (
          <FieldError message={errors.fullName} />
        ) : null}
      </label>

      <label className="block sm:col-span-2">
        <span className={ADDRESS_LABEL_CLASS}>Phone number</span>
        <input
          className={ADDRESS_INPUT_CLASS}
          inputMode="tel"
          autoComplete="tel"
          placeholder="01700000000"
          disabled={disabled}
          value={values.phone}
          onChange={(event) => onChange({ phone: event.target.value })}
        />
        {errors.phone ? <FieldError message={errors.phone} /> : null}
      </label>

      <label className="block sm:col-span-2">
        <span className={ADDRESS_LABEL_CLASS}>Address line</span>
        <input
          className={ADDRESS_INPUT_CLASS}
          autoComplete="street-address"
          placeholder="House 12, Road 5, Dhanmondi"
          disabled={disabled}
          value={values.addressLine}
          onChange={(event) => onChange({ addressLine: event.target.value })}
        />
        {errors.addressLine ? <FieldError message={errors.addressLine} /> : null}
      </label>

      <label className="block">
        <span className={ADDRESS_LABEL_CLASS}>Division</span>
        <div className="relative">
          <select
            className={selectClass}
            disabled={disabled || divisions.length === 0}
            value={values.division}
            onChange={(event) => handleDivisionChange(event.target.value)}
          >
            <option value="">Select Division</option>
            {divisions.map((division) => (
              <option key={division.name} value={division.name}>
                {division.name}
              </option>
            ))}
          </select>
          <MaterialIcon
            name="expand_more"
            className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[18px] text-stone-500"
          />
        </div>
        {errors.division ? <FieldError message={errors.division} /> : null}
      </label>

      <label className="block">
        <span className={ADDRESS_LABEL_CLASS}>District</span>
        <div className="relative">
          <select
            className={selectClass}
            // Nothing to choose until a division is picked.
            disabled={disabled || !values.division || availableDistricts.length === 0}
            value={values.district}
            onChange={(event) => onChange({ district: event.target.value })}
          >
            <option value="">Select District</option>
            {availableDistricts.map((district) => (
              <option key={district} value={district}>
                {district}
              </option>
            ))}
          </select>
          <MaterialIcon
            name="expand_more"
            className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[18px] text-stone-500"
          />
        </div>
        {errors.district ? <FieldError message={errors.district} /> : null}
      </label>

      <label className="block sm:col-span-2">
        <span className={ADDRESS_LABEL_CLASS}>Postal code</span>
        <input
          className={ADDRESS_INPUT_CLASS}
          inputMode="numeric"
          autoComplete="postal-code"
          placeholder="1205"
          disabled={disabled}
          value={values.postalCode}
          onChange={(event) => onChange({ postalCode: event.target.value })}
        />
        {errors.postalCode ? <FieldError message={errors.postalCode} /> : null}
      </label>

      {showDefaultOption ? (
        <label className="flex items-center gap-3 text-sm text-stone-700 sm:col-span-2">
          <input
            type="checkbox"
            className="h-4 w-4 accent-champagne-gold"
            disabled={disabled}
            checked={values.isDefault}
            onChange={(event) => onChange({ isDefault: event.target.checked })}
          />
          <span>Make this my default delivery address</span>
        </label>
      ) : null}
    </div>
  )
}

function FieldError({ message }: { message: string }) {
  return (
    <span className="mt-1 flex items-center gap-1.5 text-xs text-error" role="alert">
      <MaterialIcon name="error" className="text-[14px]" />
      {message}
    </span>
  )
}