import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import {
  AlertTriangle,
  Check,
  Copy,
  KeyRound,
  RefreshCw,
  Server,
  ShieldAlert,
} from 'lucide-react'
import { SupportService } from '../api/services/SupportService'
import { getApiBaseUrl } from '../api/utils/mediaUrl'
import { AdminPageHeader } from '../components/admin/AdminPageHeader'
import { LoadingState, StateView } from '../components/common/StateView'
import { ConfirmDialog } from '../components/ui/ConfirmDialog'
import { useToast } from '../context/ToastContext'
import { useApiQuery } from '../hooks/useApiQuery'

function resolveAbsoluteAiApiBaseUrl(): string {
  const apiBase = getApiBaseUrl()
  if (/^https?:\/\//i.test(apiBase)) {
    return `${apiBase}/v1/ai-support`
  }
  const origin = typeof window !== 'undefined' ? window.location.origin : ''
  return `${origin}${apiBase.startsWith('/') ? '' : '/'}${apiBase}/v1/ai-support`
}

export function AdminSupportApiKeyPage() {
  const queryClient = useQueryClient()
  const { notify } = useToast()
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [revealedKey, setRevealedKey] = useState<string | null>(null)
  const [copiedField, setCopiedField] = useState<'url' | 'key' | null>(null)

  const configQuery = useApiQuery({
    queryKey: ['admin-support-config'],
    queryFn: () => SupportService.getAdminConfig(),
  })

  const generateMutation = useMutation({
    mutationFn: () => SupportService.generateApiKey(),
    onSuccess: (generated) => {
      setRevealedKey(generated.apiKey)
      setConfirmOpen(false)
      void queryClient.invalidateQueries({ queryKey: ['admin-support-config'] })
      notify('New API key generated. Copy and store it now.', 'success')
    },
    onError: () => {
      setConfirmOpen(false)
      notify('Could not generate API key. Please try again.', 'error')
    },
  })

  const aiApiBaseUrl = resolveAbsoluteAiApiBaseUrl()

  const copyValue = async (value: string, field: 'url' | 'key') => {
    try {
      await navigator.clipboard.writeText(value)
      setCopiedField(field)
      notify(field === 'url' ? 'API Base URL copied.' : 'API key copied to clipboard.', 'success')
      window.setTimeout(() => setCopiedField(null), 2200)
    } catch {
      notify('Clipboard access failed. Copy the value manually.', 'error')
    }
  }

  const config = configQuery.data

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <AdminPageHeader eyebrow="Support System" title="API Key Management" />

      {configQuery.isLoading ? <LoadingState /> : null}
      {configQuery.isError ? (
        <StateView
          title="Could not load API key status"
          description="Try reloading this page to inspect your integration credentials."
          actionLabel="Retry"
          onAction={() => void configQuery.refetch()}
          icon="error"
        />
      ) : null}

      {config ? (
        <div className="space-y-5">
          {/* E-commerce AI API Base URL */}
          <section className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-3 flex items-center gap-2.5">
              <Server size={17} className="text-slate-500" />
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                E-commerce AI API Base URL
              </h2>
            </div>
            <p className="mb-3 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
              Configure this URL inside your external AI Support System so it can query live products, orders, payments, and file support tickets.
            </p>

            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <input
                type="text"
                readOnly
                value={aiApiBaseUrl}
                aria-label="E-commerce AI API Base URL"
                className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 font-mono text-xs text-slate-800 outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
              />
              <button
                type="button"
                onClick={() => void copyValue(aiApiBaseUrl, 'url')}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-800 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
              >
                {copiedField === 'url' ? <Check size={15} className="text-emerald-600" /> : <Copy size={15} />}
                {copiedField === 'url' ? 'Copied' : 'Copy URL'}
              </button>
            </div>
          </section>

          {/* X-API-Key Management */}
          <section className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div className="space-y-1">
                <div className="flex items-center gap-2.5">
                  <KeyRound size={17} className="text-slate-500" />
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    System-to-System API Key (X-API-Key)
                  </h2>
                </div>
                <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                  Only a one-way SHA-256 hash is stored in the database. Rotating the key invalidates the previous key immediately.
                </p>
              </div>

              <button
                type="button"
                disabled={generateMutation.isPending}
                onClick={() => setConfirmOpen(true)}
                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-slate-800 disabled:opacity-60 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-white"
              >
                <RefreshCw size={14} className={generateMutation.isPending ? 'animate-spin' : ''} />
                {config.hasApiKey ? 'Generate / Rotate API Key' : 'Generate API Key'}
              </button>
            </div>

            <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/60">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Active Key Prefix
                </span>
                {config.hasApiKey && config.apiKeyPrefix ? (
                  <code className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-mono text-xs font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100">
                    {config.apiKeyPrefix}
                  </code>
                ) : (
                  <span className="text-xs font-medium text-amber-700 dark:text-amber-400">
                    No API key generated yet
                  </span>
                )}
              </div>
            </div>

            {/* One-time reveal banner */}
            {revealedKey ? (
              <div
                role="alert"
                className="mt-4 rounded-xl border border-amber-300 bg-amber-50 p-4 dark:border-amber-700/60 dark:bg-amber-950/30"
              >
                <div className="flex items-start gap-2.5">
                  <AlertTriangle
                    size={18}
                    className="mt-0.5 shrink-0 text-amber-700 dark:text-amber-400"
                  />
                  <div className="min-w-0 flex-1 space-y-2.5">
                    <div>
                      <p className="text-xs font-bold text-amber-900 dark:text-amber-200">
                        Copy your new X-API-Key now — it will not be shown again
                      </p>
                      <p className="mt-0.5 text-xs text-amber-800/90 dark:text-amber-300/90">
                        Store this secret in your external AI Support System environment variables. Once you leave or refresh this page, only the prefix remains visible.
                      </p>
                    </div>
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                      <code className="block flex-1 overflow-x-auto rounded-lg border border-amber-200 bg-white px-3 py-2 font-mono text-xs font-semibold text-slate-900 dark:border-amber-800 dark:bg-slate-950 dark:text-slate-100">
                        {revealedKey}
                      </code>
                      <button
                        type="button"
                        onClick={() => void copyValue(revealedKey, 'key')}
                        className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg bg-amber-700 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-amber-800"
                      >
                        {copiedField === 'key' ? <Check size={14} /> : <Copy size={14} />}
                        {copiedField === 'key' ? 'Copied' : 'Copy Key'}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ) : null}
          </section>

          {/* Security Notice */}
          <section className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-start gap-3">
              <ShieldAlert size={18} className="mt-0.5 shrink-0 text-slate-500" />
              <div className="space-y-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                <p className="font-semibold text-slate-900 dark:text-slate-100">
                  Integration Authentication Headers
                </p>
                <p>
                  Every server-to-server call to <code className="font-mono">/api/v1/ai-support/*</code> must include{' '}
                  <code className="font-mono">X-API-Key</code>. Private customer endpoints (<code className="font-mono">/customer/*</code>) additionally require{' '}
                  <code className="font-mono">X-Customer-Token</code> with the 30-minute scoped JWT provided by the storefront widget.
                </p>
              </div>
            </div>
          </section>
        </div>
      ) : null}

      <ConfirmDialog
        open={confirmOpen}
        title={config?.hasApiKey ? 'Rotate Support API Key?' : 'Generate Support API Key?'}
        description={
          config?.hasApiKey
            ? 'Generating a new API key immediately revokes the existing key. Your external AI Support System will need the new key to continue calling Siora APIs.'
            : 'A new cryptographically secure API key will be generated and displayed once. Make sure you copy and store it safely.'
        }
        confirmLabel={config?.hasApiKey ? 'Rotate Key' : 'Generate Key'}
        variant={config?.hasApiKey ? 'danger' : 'default'}
        onCancel={() => setConfirmOpen(false)}
        onConfirm={() => generateMutation.mutate()}
      />
    </div>
  )
}
