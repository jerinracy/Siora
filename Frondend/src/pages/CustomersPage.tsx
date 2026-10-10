import { formatCurrency } from '../utils/format'
import { LoadingState, StateView } from '../components/common/StateView'
import { useApiQuery } from '../hooks/useApiQuery'
import { CustomerService } from '../api/services/CustomerService'

export function CustomersPage() {
  const customersQuery = useApiQuery({
    queryKey: ['admin', 'customers'],
    queryFn: () => CustomerService.getAll(),
  })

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

  const customers = customersQuery.data ?? []

  return (
    <main className="mx-auto max-w-container-max space-y-6">
      <section className="rounded-[32px] border border-slate-300 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-950">
        <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-3xl font-semibold tracking-tight text-slate-950 dark:text-slate-100">Customers</h1>
            <p className="mt-2 max-w-2xl text-sm text-slate-600 dark:text-slate-400">
              Manage customer accounts, order history, and lifetime value in one clean admin view.
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-300 text-left text-sm dark:divide-slate-800">
            <thead className="bg-slate-50 text-slate-600 dark:bg-slate-900 dark:text-slate-400">
              <tr>
                <th className="px-4 py-3 font-semibold uppercase tracking-[0.18em]">Name</th>
                <th className="px-4 py-3 font-semibold uppercase tracking-[0.18em]">Email</th>
                <th className="px-4 py-3 font-semibold uppercase tracking-[0.18em]">Phone</th>
                <th className="px-4 py-3 font-semibold uppercase tracking-[0.18em]">Status</th>
                <th className="px-4 py-3 font-semibold uppercase tracking-[0.18em]">Orders</th>
                <th className="px-4 py-3 text-right font-semibold uppercase tracking-[0.18em]">Total Spent</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-300 dark:divide-slate-800">
              {customers.map((customer) => (
                <tr key={customer.id} className="border-b border-slate-300 bg-white transition-colors hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-950 dark:hover:bg-slate-900">
                  <td className="whitespace-nowrap px-4 py-4 font-medium text-slate-950 dark:text-slate-100">{customer.name}</td>
                  <td className="px-4 py-4 text-slate-600 dark:text-slate-300">{customer.email}</td>
                  <td className="px-4 py-4 text-slate-600 dark:text-slate-300">{customer.phone}</td>
                  <td className="px-4 py-4 text-slate-600 dark:text-slate-300">{customer.status}</td>
                  <td className="px-4 py-4 text-slate-600 dark:text-slate-300">{customer.ordersCount}</td>
                  <td className="whitespace-nowrap px-4 py-4 text-right font-medium text-slate-950 dark:text-slate-100">{formatCurrency(customer.totalSpent)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  )
}
