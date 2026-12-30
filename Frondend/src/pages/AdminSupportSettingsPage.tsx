import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useEffect, useState, type FormEvent } from 'react'
import { Globe, MessageSquare, PhoneCall, Save, ShieldCheck } from 'lucide-react'
import {
  SupportService,
  type AdminSupportConfig,
} from '../api/services/SupportService'
import { AdminPageHeader } from '../components/admin/AdminPageHeader'
import { LoadingState, StateView } from '../components/common/StateView'
import { useToast } from '../context/ToastContext'
import { useApiQuery } from '../hooks/useApiQuery'

interface ToggleSwitchProps {
  id: string
  checked: boolean
  onChange: (checked: boolean) => void
  label: string
  description: string
  disabled?: boolean
}

function ToggleSwitch({
  id,
  checked,
  onChange,
  label,
  description,
  disabled = false,
}: ToggleSwitchProps) {
  return (
    <div className="flex items-start justify-between gap-4 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-950/50">
      <div className="min-w-0">
        <label
          htmlFor={id}
          className={`block text-sm font-semibold text-slate-900 dark:text-slate-100 ${disabled ? 'opacity-50' : 'cursor-pointer'}`}
        >
          {label}
        </label>
        <p className="mt-0.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
          {description}
        </p>
      </div>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={`relative mt-0.5 inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-champagne-gold focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 ${
          checked ? 'bg-slate-900 dark:bg-champagne-gold' : 'bg-slate-300 dark:bg-slate-700'
        }`}
      >
        <span
          className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-sm transition-transform ${
            checked ? 'translate-x-6' : 'translate-x-1'
          }`}
        />
      </button>
    </div>
  )
}

function SupportSettingsForm({
  config,
  onSaved,
}: {
  config: AdminSupportConfig
  onSaved: (next: AdminSupportConfig) => void
}) {
  const { notify } = useToast()
  const [aiSystemBaseUrl, setAiSystemBaseUrl] = useState(config.aiSystemBaseUrl)
  const [isAiEnabled, setIsAiEnabled] = useState(config.isAiEnabled)
  const [enableLoggedInChat, setEnableLoggedInChat] = useState(config.enableLoggedInChat)
  const [enableLoggedInCall, setEnableLoggedInCall] = useState(config.enableLoggedInCall)
  const [enableGuestChat, setEnableGuestChat] = useState(config.enableGuestChat)
  const [enableGuestCall, setEnableGuestCall] = useState(config.enableGuestCall)
  const [validationError, setValidationError] = useState<string | null>(null)

  useEffect(() => {
    setAiSystemBaseUrl(config.aiSystemBaseUrl)
    setIsAiEnabled(config.isAiEnabled)
    setEnableLoggedInChat(config.enableLoggedInChat)
    setEnableLoggedInCall(config.enableLoggedInCall)
    setEnableGuestChat(config.enableGuestChat)
    setEnableGuestCall(config.enableGuestCall)
  }, [config])

  const saveMutation = useMutation({
    mutationFn: () =>
      SupportService.updateAdminConfig({
        aiSystemBaseUrl: aiSystemBaseUrl.trim().replace(/\/+$/, ''),
        isAiEnabled,
        enableLoggedInChat,
        enableLoggedInCall,
        enableGuestChat,
        enableGuestCall,
      }),
    onSuccess: (saved) => {
      onSaved(saved)
      notify('Support system settings saved.', 'success')
    },
    onError: () => {
      notify('Could not save support settings. Please try again.', 'error')
    },
  })

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    setValidationError(null)
    const trimmed = aiSystemBaseUrl.trim()
    if (trimmed) {
      try {
        const parsed = new URL(trimmed)
        if (!['http:', 'https:'].includes(parsed.protocol)) {
          setValidationError('Base URL must start with http:// or https://.')
          return
        }
      } catch {
        setValidationError('Enter a valid URL (for example, https://support.example.com).')
        return
      }
    }
    saveMutation.mutate()
  }

  const trimmedPreview = aiSystemBaseUrl.trim().replace(/\/+$/, '')

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {/* Master Toggle */}
      <section className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div
              className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                isAiEnabled
                  ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                  : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
              }`}
            >
              <ShieldCheck size={20} />
            </div>
            <div>
              <div className="flex items-center gap-2.5">
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Support System Status
                </h2>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ${
                    isAiEnabled
                      ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                      : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      isAiEnabled ? 'bg-emerald-500' : 'bg-slate-400'
                    }`}
                  />
                  {isAiEnabled ? 'Enabled' : 'Disabled'}
                </span>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                Master switch controlling both the storefront Live Support launcher and external API access. When turned off, external API calls receive HTTP 503.
              </p>
            </div>
          </div>

          <button
            id="master-ai-toggle"
            type="button"
            role="switch"
            aria-checked={isAiEnabled}
            aria-label="Enable Support System"
            onClick={() => setIsAiEnabled((prev) => !prev)}
            className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-champagne-gold focus-visible:ring-offset-2 ${
              isAiEnabled ? 'bg-emerald-600' : 'bg-slate-300 dark:bg-slate-700'
            }`}
          >
            <span
              className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform ${
                isAiEnabled ? 'translate-x-6' : 'translate-x-1'
              }`}
            />
          </button>
        </div>
      </section>

      {/* External Support System URL */}
      <section className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-4 flex items-center gap-2.5 border-b border-slate-100 pb-3 dark:border-slate-800">
          <Globe size={17} className="text-slate-500" />
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            External Support Endpoint
          </h2>
        </div>

        <label className="block">
          <span className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
            AI Support System Base URL
          </span>
          <input
            type="url"
            value={aiSystemBaseUrl}
            onChange={(event) => setAiSystemBaseUrl(event.target.value)}
            placeholder="https://ai-support.example.com"
            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-slate-900 focus:ring-1 focus:ring-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:border-champagne-gold dark:focus:ring-champagne-gold"
          />
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
            The storefront widget embeds{' '}
            <code className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] text-slate-700 dark:bg-slate-800 dark:text-slate-300">
              {trimmedPreview ? `${trimmedPreview}/widget` : '<base-url>/widget'}
            </code>{' '}
            and delivers customer session tokens strictly over postMessage.
          </p>
        </label>

        {validationError ? (
          <p className="mt-2.5 text-xs font-medium text-red-600 dark:text-red-400">
            {validationError}
          </p>
        ) : null}
      </section>

      {/* Channel Access Matrix */}
      <section className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-4 flex items-center gap-2.5 border-b border-slate-100 pb-3 dark:border-slate-800">
          <MessageSquare size={17} className="text-slate-500" />
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Channel Permissions
          </h2>
        </div>

        <div className="grid gap-5 lg:grid-cols-2">
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
              <span>Logged-in Customers</span>
            </div>
            <ToggleSwitch
              id="toggle-logged-in-chat"
              checked={enableLoggedInChat}
              onChange={setEnableLoggedInChat}
              label="Enable Chat"
              description="Signed-in shoppers can open text chat with live order and profile context."
            />
            <ToggleSwitch
              id="toggle-logged-in-call"
              checked={enableLoggedInCall}
              onChange={setEnableLoggedInCall}
              label="Enable Call"
              description="Signed-in shoppers can start a live voice call from the support widget."
            />
          </div>

          <div className="space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
              <PhoneCall size={13} className="text-slate-400" />
              <span>Guest Visitors</span>
            </div>
            <ToggleSwitch
              id="toggle-guest-chat"
              checked={enableGuestChat}
              onChange={setEnableGuestChat}
              label="Enable Chat"
              description="Anonymous visitors can ask product and policy questions via chat."
            />
            <ToggleSwitch
              id="toggle-guest-call"
              checked={enableGuestCall}
              onChange={setEnableGuestCall}
              label="Enable Call"
              description="Allow anonymous visitors to initiate voice calls without signing in."
            />
          </div>
        </div>
      </section>

      <div className="flex items-center justify-end gap-3">
        <button
          type="submit"
          disabled={saveMutation.isPending}
          className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-medium text-white shadow-sm transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-white"
        >
          <Save size={16} />
          {saveMutation.isPending ? 'Saving...' : 'Save changes'}
        </button>
      </div>
    </form>
  )
}

export function AdminSupportSettingsPage() {
  const queryClient = useQueryClient()
  const configQuery = useApiQuery({
    queryKey: ['admin-support-config'],
    queryFn: () => SupportService.getAdminConfig(),
  })

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <AdminPageHeader eyebrow="Support System" title="AI Settings & Controls" />

      {configQuery.isLoading ? <LoadingState /> : null}
      {configQuery.isError ? (
        <StateView
          title="Could not load support settings"
          description="Check your connection and try loading the configuration again."
          actionLabel="Retry"
          onAction={() => void configQuery.refetch()}
          icon="error"
        />
      ) : null}

      {configQuery.data ? (
        <SupportSettingsForm
          config={configQuery.data}
          onSaved={(saved) => {
            queryClient.setQueryData(['admin-support-config'], saved)
            void queryClient.invalidateQueries({ queryKey: ['support-public-config'] })
          }}
        />
      ) : null}
    </div>
  )
}
