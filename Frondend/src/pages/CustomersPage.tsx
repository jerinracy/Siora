import { useMemo, useState } from 'react'
import { CheckCircle2, Search, Users, Wallet, X } from 'lucide-react'
import { formatCurrency } from '../utils/format'
import { LoadingState, StateView } from '../components/common/StateView'
import { Badge } from '../components/ui/Badge'
import { useApiQuery } from '../hooks/useApiQuery'
import { CustomerService } from '../api/services/CustomerService'
import { AdminPageHeader } from '../components/admin/AdminPageHeader'
import { AdminStatCard } from '../components/admin/AdminStatCard'

export function CustomersPage() {
  const customersQuery = useApiQuery({
    queryKey: ['admin', 'customers'],
    queryFn: () => CustomerService.getAll(),
  })
  const [search, setSearch] = useState('')

  const customers = useMemo(() => customersQuery.data ?? [], [customersQuery.data])

  const filteredCustomers = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return customers
    return customers.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        (c.email && c.email.toLowerCase().includes(q)) ||
        (c.phone && c.phone.includes(q))
    )
  }, [customers, search])

  const totalSpentAll = useMemo(
    () => customers.reduce((sum, c) => sum + (c.totalSpent || 0), 0),
    [customers]
  )

  const activeCount = useMemo(
    () => customers.filter((c) => c.status === 'Active' || !c.status).length,
    [customers]
  )

  if (customersQuery.isLoading) {
    return <LoadingState />
  }

  if (customersQuery.isError) {
    return (
      <StateView
        title="Could not load customers"
        description="Unable to load customers from the API."
        actionLabel="Retry"
        onAction={() => void customersQuery.refetch()}
        icon="error"
      />
    )
  }

  return (
    <div className="mx-auto flex max-w-container-max flex-col gap-4 pb-8">
      {/* ── Page Header (Clean, no hint text) ─────────────────────────────── */}
      <AdminPageHeader eyebrow="CRM & Accounts" title="Customers" />

      {/* ── Prominent KPI Cards ───────────────────────────────────────────── */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <AdminStatCard
          label="Total Customers"
          value={customers.length}
          variant="purple"
          icon={<Users />}
        />
        <AdminStatCard
          label="Active Accounts"
          value={activeCount}
          variant="green"
          icon={<CheckCircle2 />}
        />
        <AdminStatCard
          label="Lifetime Revenue"
          value={formatCurrency(totalSpentAll)}
          variant="gold"
          icon={<Wallet />}
        />
        <AdminStatCard
          label="Filtered Count"
          value={filteredCustomers.length}
          variant="blue"
          icon={<Search />}
        />
      </div>

      {/* ── Search Bar ────────────────────────────────────────────────────── */}
      <div className="flex flex-col gap-2 rounded-xl border border-slate-200/80 bg-white p-3 shadow-xs dark:border-slate-800 dark:bg-slate-900 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 sm:max-w-md">
          <Search
            size={15}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
          />
          <input
            type="text"
            placeholder="Search customers by name, email, or phone..."
            className="w-full rounded-lg border border-slate-200 bg-slate-50/80 py-1.5 pl-8 pr-8 text-xs text-slate-900 outline-none transition focus:border-champagne-gold focus:bg-white dark:border-slate-800 dark:bg-slate-800/80 dark:text-slate-100 dark:focus:border-champagne-gold dark:focus:bg-slate-800"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          {search ? (
            <button
              type="button"
              onClick={() => setSearch('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
            >
              <X size={13} />
            </button>
          ) : null}
        </div>
        <p className="text-[11px] text-slate-500 dark:text-slate-400">
          Showing <span className="font-semibold text-slate-900 dark:text-slate-100">{filteredCustomers.length}</span> of {customers.length} customers
        </p>
      </div>

      {/* ── Customers Data Table ─────────────────────────────────────────── */}
      <div className="overflow-hidden rounded-xl border border-slate-200/80 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/60 text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-500">
                <th className="px-4 py-3 font-semibold">Customer</th>
                <th className="px-4 py-3 font-semibold">Email</th>
                <th className="px-4 py-3 font-semibold">Phone</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold">Orders</th>
                <th className="px-4 py-3 text-right font-semibold">Total Spent</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
              {filteredCustomers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center">
                    <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      No customer accounts found
                    </p>
                  </td>
                </tr>
              ) : (
                filteredCustomers.map((customer) => {
                  const initials =
                    customer.name
                      ?.split(' ')
                      .map((n) => n[0])
                      .join('')
                      .toUpperCase()
                      .slice(0, 2) || 'CU'

                  return (
                    <tr
                      key={customer.id}
                      className="group transition-colors hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                    >
                      <td className="px-4 py-2.5">
                        <div className="flex items-center gap-2">
                          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-100 text-[10px] font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                            {initials}
                          </span>
                          <span className="font-semibold text-slate-900 transition-colors group-hover:text-champagne-gold dark:text-slate-100">
                            {customer.name}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-2.5 text-slate-600 dark:text-slate-300">
                        {customer.email || '—'}
                      </td>
                      <td className="px-4 py-2.5 text-slate-600 dark:text-slate-300">
                        {customer.phone || '—'}
                      </td>
                      <td className="px-4 py-2.5">
                        <Badge
                          variant={customer.status === 'Active' || !customer.status ? 'success' : 'default'}
                          className="px-2 py-0.5 text-[9px] tracking-wider"
                        >
                          {customer.status || 'Active'}
                        </Badge>
                      </td>
                      <td className="px-4 py-2.5 font-medium text-slate-800 dark:text-slate-200">
                        {customer.ordersCount}
                      </td>
                      <td className="px-4 py-2.5 text-right font-bold text-slate-900 dark:text-slate-100">
                        {formatCurrency(customer.totalSpent)}
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
