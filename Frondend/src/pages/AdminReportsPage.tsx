import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Download, TrendingUp, Users, ShoppingCart, DollarSign, AlertTriangle, ArrowUpRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Badge } from '../components/ui/Badge'
import { LoadingState, StateView } from '../components/common/StateView'
import { formatCurrency, formatDate } from '../utils/format'
import { useApiQuery } from '../hooks/useApiQuery'
import { DashboardService } from '../api/services/DashboardService'
import { AdminPageHeader } from '../components/admin/AdminPageHeader'
import { AdminStatCard } from '../components/admin/AdminStatCard'

const cardVariants = ['purple', 'blue', 'peach', 'green'] as const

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

  const getMetricIcon = (index: number) => {
    switch (index) {
      case 0:
        return <DollarSign />
      case 1:
        return <ShoppingCart />
      case 2:
        return <TrendingUp />
      default:
        return <Users />
    }
  }

  return (
    <div className="space-y-4">
      {/* Page Header */}
      <AdminPageHeader title="Analytics & Reports">
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
        >
          <Download size={14} />
          Export Report
        </button>
      </AdminPageHeader>

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {metrics.map((metric, idx) => (
          <AdminStatCard
            key={metric.label}
            label={metric.label}
            value={metric.value}
            variant={cardVariants[idx % cardVariants.length]}
            trend={metric.trend}
            icon={getMetricIcon(idx)}
          />
        ))}
      </div>

      {/* Main Charts & Stock Section */}
      <div className="grid gap-4 lg:grid-cols-3">
        {/* Revenue Performance Chart */}
        <div className="rounded-xl border border-slate-200/80 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900 lg:col-span-2 sm:p-5">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">Revenue Performance</h2>
            </div>
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
              Last 30 Days
            </span>
          </div>

          <div className="mt-4 h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trendData} margin={{ top: 10, right: 10, left: -15, bottom: 0 }}>
                <defs>
                  <linearGradient id="reportRevenue" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.25} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                <XAxis dataKey="name" tick={{ fill: '#94a3b8', fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: '#94a3b8', fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip
                  formatter={(value) => [
                    new Intl.NumberFormat('en-US', { style: 'currency', currency: 'BDT' }).format(Number(value)),
                    'Revenue',
                  ]}
                  contentStyle={{
                    backgroundColor: '#ffffff',
                    borderRadius: '8px',
                    border: '1px solid #e2e8f0',
                    fontSize: '11px',
                    boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)',
                  }}
                />
                <Area type="monotone" dataKey="revenue" stroke="#10b981" strokeWidth={2} fillOpacity={1} fill="url(#reportRevenue)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Low Stock Alerts */}
        <div className="rounded-xl border border-slate-200/80 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900 sm:p-5 flex flex-col">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-1.5">
              <AlertTriangle size={15} className="text-amber-500" />
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">Low Stock Alerts</h2>
            </div>
            <Link
              to="/admin/inventory"
              className="text-[11px] font-semibold text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200"
            >
              Manage
            </Link>
          </div>

          <div className="mt-3 space-y-2 flex-1 overflow-y-auto max-h-64">
            {lowStockProducts.length === 0 ? (
              <p className="text-center py-8 text-xs text-slate-400">All inventory levels are healthy.</p>
            ) : (
              lowStockProducts.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50/60 p-2.5 dark:border-slate-800 dark:bg-slate-800/40"
                >
                  <div className="min-w-0 pr-2">
                    <p className="truncate text-xs font-semibold text-slate-900 dark:text-slate-100">{item.name}</p>
                    <p className="text-[10px] text-red-500 font-medium">Only {item.stock} left in stock</p>
                  </div>
                  <span className="shrink-0 rounded-full bg-red-100 px-2 py-0.5 text-[10px] font-bold text-red-700 dark:bg-red-950/40 dark:text-red-400">
                    Restock
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Bottom Section: Recent Orders & Demand Pulse */}
      <div className="grid gap-4 lg:grid-cols-3">
        {/* Recent Orders Compact Table */}
        <div className="rounded-xl border border-slate-200/80 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900 lg:col-span-2 sm:p-5">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">Recent Transactions</h2>
            <Link
              to="/admin/orders"
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200"
            >
              View all
              <ArrowUpRight size={12} />
            </Link>
          </div>

          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-100 bg-slate-50/75 text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-900/50">
                <tr>
                  <th className="px-3 py-2">Order</th>
                  <th className="px-3 py-2">Customer</th>
                  <th className="px-3 py-2">Date</th>
                  <th className="px-3 py-2">Status</th>
                  <th className="px-3 py-2 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                {recentOrders.slice(0, 5).map((order) => (
                  <tr key={order.id} className="transition hover:bg-slate-50/50 dark:hover:bg-slate-800/30">
                    <td className="px-3 py-2 font-mono text-[11px] font-semibold text-slate-900 dark:text-slate-100">
                      {order.number}
                    </td>
                    <td className="px-3 py-2 font-medium text-slate-700 dark:text-slate-300">
                      {order.customer.name}
                    </td>
                    <td className="px-3 py-2 text-[11px] text-slate-500">
                      {formatDate(order.createdAt)}
                    </td>
                    <td className="px-3 py-2">
                      <span
                        className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          order.status === 'Delivered'
                            ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400'
                            : order.status === 'Processing'
                            ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-400'
                            : 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400'
                        }`}
                      >
                        {order.status}
                      </span>
                    </td>
                    <td className="px-3 py-2 text-right font-mono font-semibold text-slate-900 dark:text-slate-100">
                      {formatCurrency(order.total)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Demand Pulse */}
        <div className="rounded-xl border border-slate-200/80 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900 sm:p-5 flex flex-col justify-between">
          <div>
            <div className="pb-3 border-b border-slate-100 dark:border-slate-800">
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">Fulfillment Pulse</h2>
            </div>
            <div className="mt-3 space-y-2.5">
              <div className="flex items-center justify-between rounded-lg border border-amber-100 bg-amber-50/50 p-3 dark:border-amber-900/30 dark:bg-amber-950/20">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-amber-800 dark:text-amber-300">Pending Orders</p>
                  <p className="mt-1 text-xl font-bold text-amber-950 dark:text-amber-100">
                    {recentOrders.filter((order) => order.status === 'Pending').length}
                  </p>
                </div>
                <span className="rounded-full bg-amber-200/80 px-2 py-0.5 text-[10px] font-bold text-amber-900 dark:bg-amber-900/60 dark:text-amber-200">
                  Active
                </span>
              </div>

              <div className="flex items-center justify-between rounded-lg border border-emerald-100 bg-emerald-50/50 p-3 dark:border-emerald-900/30 dark:bg-emerald-950/20">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-800 dark:text-emerald-300">Delivered Orders</p>
                  <p className="mt-1 text-xl font-bold text-emerald-950 dark:text-emerald-100">
                    {recentOrders.filter((order) => order.status === 'Delivered').length}
                  </p>
                </div>
                <span className="rounded-full bg-emerald-200/80 px-2 py-0.5 text-[10px] font-bold text-emerald-900 dark:bg-emerald-900/60 dark:text-emerald-200">
                  Fulfilled
                </span>
              </div>

              <div className="flex items-center justify-between rounded-lg border border-blue-100 bg-blue-50/50 p-3 dark:border-blue-900/30 dark:bg-blue-950/20">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-blue-800 dark:text-blue-300">Low Stock SKUs</p>
                  <p className="mt-1 text-xl font-bold text-blue-950 dark:text-blue-100">{lowStockProducts.length}</p>
                </div>
                <span className="rounded-full bg-blue-200/80 px-2 py-0.5 text-[10px] font-bold text-blue-900 dark:bg-blue-900/60 dark:text-blue-200">
                  Inventory
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
