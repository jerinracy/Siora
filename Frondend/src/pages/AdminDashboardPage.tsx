import { Link } from 'react-router-dom'
import { Area, AreaChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { formatCurrency, formatDate } from '../utils/format'
import { Badge } from '../components/ui/Badge'
import { MaterialIcon } from '../components/ui/MaterialIcon'
import { SmartImage } from '../components/ui/SmartImage'
import { LoadingState, StateView } from '../components/common/StateView'
import { useApiQuery } from '../hooks/useApiQuery'
import { DashboardService } from '../api/services/DashboardService'

export function AdminDashboardPage() {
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
        title="Could not load dashboard"
        description="Unable to load dashboard metrics from the API."
        actionLabel="Retry"
        onAction={() => void summaryQuery.refetch()}
        icon="error"
      />
    )
  }

  const { metrics, revenueSeries, statusBreakdown, lowStockProducts, recentOrders } = summaryQuery.data

  return (
    <div className="mx-auto grid max-w-container-max gap-6">
      <section className="space-y-6 rounded-[32px] border border-slate-300 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-950">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="text-sm uppercase tracking-[0.35em] text-slate-600 dark:text-slate-400">Admin overview</p>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-950 dark:text-slate-100">Dashboard</h1>
          </div>
          <div className="inline-flex items-center gap-3 rounded-2xl bg-slate-50 px-4 py-3 text-sm text-slate-700 dark:bg-slate-900 dark:text-slate-300">
            <span className="rounded-full bg-slate-200 px-3 py-1 text-xs uppercase tracking-[0.3em] text-slate-600 dark:bg-slate-800 dark:text-slate-300">7d</span>
            <span className="rounded-full bg-transparent px-3 py-1 text-xs uppercase tracking-[0.3em] text-slate-600 dark:text-slate-300">30d</span>
            <span className="rounded-full bg-transparent px-3 py-1 text-xs uppercase tracking-[0.3em] text-slate-600 dark:text-slate-300">12m</span>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {metrics.map((metric) => (
            <div key={metric.label} className="rounded-2xl border border-slate-300 bg-slate-50 p-4 transition hover:border-champagne-gold dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-start justify-between gap-2">
                <div className="rounded-xl bg-champagne-gold/15 p-1.5 text-champagne-gold">
                  <MaterialIcon name={metric.icon} className="block text-[18px] leading-none" />
                </div>
                {metric.trend ? <Badge className="shrink-0 px-2 py-0.5 text-[10px] tracking-[0.12em]">{metric.trend}</Badge> : null}
              </div>
              <p className="mt-3 truncate text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-600 dark:text-slate-400" title={metric.label}>
                {metric.label}
              </p>
              <p className="mt-1 truncate text-2xl font-semibold leading-tight text-slate-950 dark:text-slate-100" title={metric.value}>
                {metric.value}
              </p>
            </div>
          ))}
        </div>
      </section>

      <section className="grid gap-6 xl:grid-cols-[1.6fr_0.9fr]">
        <div className="rounded-[32px] border border-slate-300 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-950">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-xl font-semibold text-slate-950 dark:text-slate-100">Revenue performance</h2>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">A quick look at revenue and order momentum for the last week.</p>
            </div>
            <div className="inline-flex items-center gap-2 rounded-2xl bg-slate-50 px-3 py-2 text-sm text-slate-700 dark:bg-slate-900 dark:text-slate-300">
              <span className="h-2.5 w-2.5 rounded-full bg-[#c9a24b]" /> Revenue
              <span className="h-2.5 w-2.5 rounded-full bg-[#0f172a]" /> Orders
            </div>
          </div>
          <div className="mt-6 h-80">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={revenueSeries} margin={{ top: 15, right: 20, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="revenueGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#c9a24b" stopOpacity={0.28} />
                    <stop offset="95%" stopColor="#c9a24b" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: '#64748b', fontSize: 12 }} />
                <YAxis axisLine={false} tickLine={false} tick={{ fill: '#64748b', fontSize: 12 }} />
                <Tooltip formatter={(value) => formatCurrency(Number(value))} />
                <Area type="monotone" dataKey="revenue" stroke="#c9a24b" fill="url(#revenueGradient)" strokeWidth={3} />
                <Area type="monotone" dataKey="orders" stroke="#0f172a" fillOpacity={0} strokeWidth={3} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-[32px] border border-slate-300 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-950">
          <div>
            <h2 className="text-xl font-semibold text-slate-950 dark:text-slate-100">Order status</h2>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">Distribution of order fulfillment stages.</p>
          </div>
          <div className="mt-6 flex h-[320px] flex-col items-center justify-center">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={statusBreakdown}
                  dataKey="value"
                  nameKey="name"
                  outerRadius={100}
                  innerRadius={58}
                  paddingAngle={4}
                >
                  {statusBreakdown.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Pie>
                <Legend verticalAlign="bottom" height={36} iconType="circle" formatter={(value) => <span className="text-sm text-slate-600 dark:text-slate-300">{value}</span>} />
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      <section className="grid gap-6 xl:grid-cols-[1.2fr_0.8fr]">
        <div className="rounded-[32px] border border-slate-300 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-950">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-xl font-semibold text-slate-950 dark:text-slate-100">Recent orders</h2>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">Most recent activity with payment and shipping indicators.</p>
            </div>
            <Link
              to="/admin/orders"
              className="rounded-2xl border border-slate-300 bg-slate-50 px-4 py-3 text-sm font-medium text-slate-700 transition hover:border-slate-300 hover:bg-slate-200 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-slate-700 dark:hover:bg-slate-800"
            >
              View all orders
            </Link>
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
                {recentOrders.slice(0, 5).map((order) => (
                  <tr key={order.id}>
                    <td className="px-6 py-4 font-semibold text-slate-950 dark:text-slate-100">{order.number}</td>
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
            <h2 className="text-xl font-semibold text-slate-950 dark:text-slate-100">Low stock alerts</h2>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">Tracked SKUs that need restocking soon.</p>
          </div>
          <div className="mt-6 space-y-4">
            {lowStockProducts.map((product) => (
              <div key={product.id} className="rounded-3xl border border-slate-300 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-900">
                <div className="flex items-center gap-4">
                  <div className="h-16 w-16 overflow-hidden rounded-3xl bg-slate-200 dark:bg-slate-800">
                    <SmartImage
                      alt={product.name}
                      className="h-full w-full"
                      imgClassName="h-full w-full object-cover"
                      src={product.imageUrl}
                    />
                  </div>
                  <div className="flex-1">
                    <p className="font-semibold text-slate-950 dark:text-slate-100">{product.name}</p>
                    <p className="text-sm text-slate-600 dark:text-slate-400">{product.category}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm text-slate-600 dark:text-slate-400">Stock</p>
                    <p className="text-lg font-semibold text-slate-950 dark:text-slate-100">{product.stock}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  )
}
