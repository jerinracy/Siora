import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Badge } from '../components/ui/Badge'
import { LoadingState, StateView } from '../components/common/StateView'
import { formatCurrency, formatDate } from '../utils/format'
import { useApiQuery } from '../hooks/useApiQuery'
import { DashboardService } from '../api/services/DashboardService'

export function AdminReportsPage() {
  const summaryQuery = useApiQuery({
    queryKey: ['admin', 'dashboard'],
    queryFn: () => DashboardService.getSummary(),
  })

  if (summaryQuery.isLoading) {
    return <LoadingState />
  }

  if (summaryQuery.isError || !summaryQuery.data) {
    return (
      <StateView
        title="Could not load reports"
        description="Unable to load report data from the API."
        actionLabel="Retry"
        onAction={() => void summaryQuery.refetch()}
        icon="error"
      />
    )
  }

  const { metrics, revenueSeries, recentOrders, lowStockProducts } = summaryQuery.data
  const trendData = revenueSeries

  return (
    <div className="mx-auto grid max-w-container-max gap-6">
      <section className="space-y-6 rounded-[32px] border border-slate-300 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-950">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="text-sm uppercase tracking-[0.35em] text-slate-600 dark:text-slate-400">Admin overview</p>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-950 dark:text-slate-100">Dashboard</h1>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button className="rounded-2xl border border-slate-300 bg-slate-50 px-4 py-3 text-sm font-medium text-slate-700 transition hover:border-slate-300 hover:bg-slate-200 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-slate-700 dark:hover:bg-slate-800">
              Export report
            </button>
            <button className="rounded-2xl bg-slate-950 px-4 py-3 text-sm font-semibold text-white transition hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-slate-200">
              New campaign
            </button>
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {metrics.map((metric) => (
            <div key={metric.label} className="rounded-3xl border border-slate-300 bg-slate-50 p-5 transition hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between gap-4">
                <div className="rounded-2xl bg-champagne-gold/10 p-3 text-champagne-gold">
                  <span className="material-symbols-outlined">{metric.icon}</span>
                </div>
                <Badge>{metric.trend}</Badge>
              </div>
              <p className="mt-5 text-sm uppercase tracking-[0.35em] text-slate-600 dark:text-slate-400">{metric.label}</p>
              <p className="mt-3 text-3xl font-semibold text-slate-950 dark:text-slate-100">{metric.value}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="grid gap-6 xl:grid-cols-[1.6fr_0.9fr]">
        <div className="rounded-[32px] border border-slate-300 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-950">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="text-xl font-semibold text-slate-950 dark:text-slate-100">Revenue vs orders</h2>
              <p className="text-sm text-slate-600 dark:text-slate-400">Track weekly performance across sales and order volume.</p>
            </div>
            <div className="inline-flex items-center gap-2 rounded-full bg-slate-100 px-3 py-2 text-sm text-slate-700 dark:bg-slate-900 dark:text-slate-300">
              <span className="font-semibold">Last 30 days</span>
            </div>
          </div>
          <div className="mt-6 h-80">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trendData} margin={{ top: 10, right: 20, left: -10, bottom: 0 }}>
                <defs>
                  <linearGradient id="revenue" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#c9a24b" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#c9a24b" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="name" tick={{ fill: '#64748b', fontSize: 12 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: '#64748b', fontSize: 12 }} axisLine={false} tickLine={false} />
                <Tooltip formatter={(value) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(Number(value))} />
                <Area type="monotone" dataKey="revenue" stroke="#c9a24b" fillOpacity={1} fill="url(#revenue)" />
                <Area type="monotone" dataKey="orders" stroke="#0f172a" fillOpacity={0.0} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-[32px] border border-slate-300 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-950">
          <div>
            <h2 className="text-xl font-semibold text-slate-950 dark:text-slate-100">Low stock alerts</h2>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">Items that require immediate restock attention.</p>
          </div>
          <div className="mt-6 space-y-4">
            {lowStockProducts.map((item) => (
              <div key={item.id} className="flex items-center justify-between rounded-3xl border border-slate-300 bg-slate-50 px-4 py-4 dark:border-slate-800 dark:bg-slate-900">
                <div>
                  <p className="font-semibold text-slate-950 dark:text-slate-100">{item.name}</p>
                  <p className="text-sm text-slate-600 dark:text-slate-400">Only {item.stock} left in stock</p>
                </div>
                <Badge variant="danger">Urgent</Badge>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="grid gap-6 xl:grid-cols-[1.15fr_0.85fr]">
        <div className="rounded-[32px] border border-slate-300 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-950">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="text-xl font-semibold text-slate-950 dark:text-slate-100">Recent orders</h2>
              <p className="text-sm text-slate-600 dark:text-slate-400">Latest orders with payment and delivery status.</p>
            </div>
            <button className="rounded-2xl border border-slate-300 bg-slate-50 px-4 py-3 text-sm font-medium text-slate-700 transition hover:border-slate-300 hover:bg-slate-200 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-slate-700 dark:hover:bg-slate-800">
              View all orders
            </button>
          </div>
          <div className="mt-6 overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-300 text-left text-sm text-slate-700 dark:divide-slate-800 dark:text-slate-300">
              <thead className="bg-slate-50 text-slate-600 dark:bg-slate-900 dark:text-slate-400">
                <tr>
                  <th className="px-6 py-4">Order</th>
                  <th className="px-6 py-4">Customer</th>
                  <th className="px-6 py-4">Date</th>
                  <th className="px-6 py-4">Status</th>
                  <th className="px-6 py-4 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-300 dark:divide-slate-800">
                {recentOrders.slice(0, 4).map((order) => (
                  <tr key={order.id}>
                    <td className="px-6 py-4 font-semibold text-slate-900 dark:text-slate-100">{order.number}</td>
                    <td className="px-6 py-4">{order.customer.name}</td>
                    <td className="px-6 py-4">{formatDate(order.createdAt)}</td>
                    <td className="px-6 py-4">
                      <Badge variant={order.status === 'Delivered' ? 'success' : order.status === 'Processing' ? 'warning' : 'info'}>{order.status}</Badge>
                    </td>
                    <td className="px-6 py-4 text-right font-semibold">{formatCurrency(order.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="rounded-[32px] border border-slate-300 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-950">
          <div>
            <h2 className="text-xl font-semibold text-slate-950 dark:text-slate-100">Demand pulse</h2>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">Status breakdown for pending and fulfilled orders.</p>
          </div>
          <div className="mt-6 space-y-4">
            <div className="rounded-3xl bg-slate-50 p-5 dark:bg-slate-900">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm text-slate-600 dark:text-slate-400">Pending orders</p>
                  <p className="mt-1 text-2xl font-semibold text-slate-950 dark:text-slate-100">
                    {recentOrders.filter((order) => order.status === 'Pending').length}
                  </p>
                </div>
                <Badge variant="warning">Active</Badge>
              </div>
            </div>
            <div className="rounded-3xl bg-slate-50 p-5 dark:bg-slate-900">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm text-slate-600 dark:text-slate-400">Delivered</p>
                  <p className="mt-1 text-2xl font-semibold text-slate-950 dark:text-slate-100">
                    {recentOrders.filter((order) => order.status === 'Delivered').length}
                  </p>
                </div>
                <Badge variant="success">Fulfilled</Badge>
              </div>
            </div>
            <div className="rounded-3xl bg-slate-50 p-5 dark:bg-slate-900">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm text-slate-600 dark:text-slate-400">Low stock SKUs</p>
                  <p className="mt-1 text-2xl font-semibold text-slate-950 dark:text-slate-100">{lowStockProducts.length}</p>
                </div>
                <Badge variant="info">Inventory</Badge>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}
