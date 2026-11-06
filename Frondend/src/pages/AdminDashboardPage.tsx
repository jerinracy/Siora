import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import {
  ArrowUpRight,
  CheckCircle2,
  Package,
  ShoppingBag,
  Users,
  CreditCard,
  AlertTriangle,
  TrendingUp,
} from 'lucide-react'
import { formatCurrency, formatDate } from '../utils/format'
import { Badge } from '../components/ui/Badge'
import { SmartImage } from '../components/ui/SmartImage'
import { LoadingState, StateView } from '../components/common/StateView'
import { useApiQuery } from '../hooks/useApiQuery'
import { DashboardService } from '../api/services/DashboardService'
import { AdminStatCard, StatCardVariant } from '../components/admin/AdminStatCard'
import { AdminPageHeader } from '../components/admin/AdminPageHeader'

const TIME_FILTERS = [
  { id: '7d', label: '7 Days' },
  { id: '30d', label: '30 Days' },
  { id: '12m', label: '12 Months' },
]

export function AdminDashboardPage() {
  const [activeTimeFilter, setActiveTimeFilter] = useState('7d')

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

  const { metrics, revenueSeries, statusBreakdown, lowStockProducts, recentOrders } =
    summaryQuery.data

  // Map metric labels to the 4 prominent pastel card variants from the reference image:
  // Card 1: Purple (Total Sales / Revenue)
  // Card 2: Blue (Total Customers)
  // Card 3: Peach (Daily Revenue / Products)
  // Card 4: Green (Total Orders / Volume)
  const getMetricConfig = (index: number, label: string): { icon: React.ReactNode; variant: StatCardVariant } => {
    const lower = label.toLowerCase()
    if (lower.includes('total revenue') || index === 0) {
      return { icon: <TrendingUp />, variant: 'purple' }
    }
    if (lower.includes('customer') || lower.includes('user') || index === 3) {
      return { icon: <Users />, variant: 'blue' }
    }
    if (lower.includes('daily revenue') || lower.includes('payment') || index === 2) {
      return { icon: <CreditCard />, variant: 'peach' }
    }
    if (lower.includes('total sales') || lower.includes('orders') || index === 1) {
      return { icon: <ShoppingBag />, variant: 'green' }
    }
    return { icon: <Package />, variant: 'slate' }
  }

  const totalOrdersCount = statusBreakdown.reduce((acc, item) => acc + item.value, 0)

  const getStatusBadgeVariant = (status: string) => {
    switch (status.toLowerCase()) {
      case 'delivered':
        return 'success'
      case 'shipped':
      case 'confirmed':
        return 'info'
      case 'processing':
      case 'pending':
        return 'warning'
      case 'cancelled':
      case 'refunded':
        return 'danger'
      default:
        return 'default'
    }
  }

  return (
    <div className="mx-auto flex max-w-container-max flex-col gap-4 pb-8">
      {/* ── Page Header (Clean, no hint text) ─────────────────────────────── */}
      <AdminPageHeader eyebrow="Admin Overview" title="Dashboard">
        <div className="inline-flex items-center rounded-xl border border-slate-200/80 bg-white p-0.5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          {TIME_FILTERS.map((filter) => {
            const isActive = activeTimeFilter === filter.id
            return (
              <button
                key={filter.id}
                type="button"
                onClick={() => setActiveTimeFilter(filter.id)}
                className={`rounded-lg px-3 py-1 text-xs font-medium transition-all duration-150 ${
                  isActive
                    ? 'bg-slate-900 text-white shadow-xs dark:bg-slate-100 dark:text-slate-950'
                    : 'text-slate-600 hover:text-slate-950 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                {filter.label}
              </button>
            )
          })}
        </div>
      </AdminPageHeader>

      {/* ── Top Metric Cards Grid (Vibrant, high-contrast, easily visible) ─── */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {metrics.map((metric, idx) => {
          const { icon, variant } = getMetricConfig(idx, metric.label)
          return (
            <AdminStatCard
              key={metric.label}
              label={metric.label}
              value={metric.value}
              trend={metric.trend}
              icon={icon}
              variant={variant}
            />
          )
        })}
      </div>

      {/* ── Analytics & Charts Grid ────────────────────────────────────────── */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1.65fr_1fr]">
        {/* Left: Revenue Performance Area Chart */}
        <div className="flex flex-col justify-between rounded-xl border border-slate-200/80 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900 sm:p-5">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <h2 className="text-sm font-bold tracking-tight text-slate-900 dark:text-slate-100 sm:text-base">
              Sales Statistic
            </h2>
            <div className="flex items-center gap-3 text-xs font-medium text-slate-600 dark:text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[#c9a24b]" />
                Revenue
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-slate-900 dark:bg-slate-300" />
                Orders
              </span>
            </div>
          </div>

          <div className="mt-4 h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={revenueSeries}
                margin={{ top: 8, right: 8, left: -24, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="sioraRevenueGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#c9a24b" stopOpacity={0.25} />
                    <stop offset="95%" stopColor="#c9a24b" stopOpacity={0.01} />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="#e2e8f0"
                  vertical={false}
                  className="stroke-slate-200/70 dark:stroke-slate-800/80"
                />
                <XAxis
                  dataKey="name"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: '#64748b', fontSize: 11 }}
                  dy={6}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: '#64748b', fontSize: 11 }}
                />
                <Tooltip
                  content={({ active, payload, label }) => {
                    if (active && payload && payload.length) {
                      const revenueVal = Number(payload[0]?.value ?? 0)
                      const ordersVal = Number(payload[1]?.value ?? 0)
                      return (
                        <div className="rounded-xl border border-slate-200/90 bg-white/95 p-2.5 shadow-md backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/95">
                          <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                            {label}
                          </p>
                          <div className="mt-1 flex flex-col">
                            <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                              {formatCurrency(revenueVal)}
                            </span>
                            <span className="text-[11px] text-slate-600 dark:text-slate-400">
                              {ordersVal} orders
                            </span>
                          </div>
                        </div>
                      )
                    }
                    return null
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="revenue"
                  stroke="#c9a24b"
                  fill="url(#sioraRevenueGrad)"
                  strokeWidth={2}
                  dot={{ r: 2.5, fill: '#c9a24b', strokeWidth: 1.5, stroke: '#ffffff' }}
                  activeDot={{ r: 4.5, fill: '#c9a24b', strokeWidth: 1.5, stroke: '#ffffff' }}
                />
                <Area
                  type="monotone"
                  dataKey="orders"
                  stroke="#0f172a"
                  fillOpacity={0}
                  strokeWidth={2}
                  className="stroke-slate-900 dark:stroke-slate-200"
                  dot={{ r: 2.5, fill: '#0f172a', strokeWidth: 1.5, stroke: '#ffffff' }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Right: Order Status Distribution Donut */}
        <div className="flex flex-col justify-between rounded-xl border border-slate-200/80 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900 sm:p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold tracking-tight text-slate-900 dark:text-slate-100 sm:text-base">
              Order Status
            </h2>
            <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-slate-600 dark:bg-slate-800 dark:text-slate-300">
              Live
            </span>
          </div>

          <div className="relative my-1 flex h-44 items-center justify-center">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={statusBreakdown}
                  dataKey="value"
                  nameKey="name"
                  outerRadius={72}
                  innerRadius={50}
                  paddingAngle={3}
                >
                  {statusBreakdown.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} stroke="transparent" />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(val, name) => [
                    `${val} orders`,
                    String(name).charAt(0).toUpperCase() + String(name).slice(1),
                  ]}
                />
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
                {totalOrdersCount}
              </span>
              <span className="text-[9px] uppercase tracking-wider text-slate-400">
                Orders
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-1.5 border-t border-slate-100 pt-2.5 dark:border-slate-800/80 sm:grid-cols-3">
            {statusBreakdown.map((item) => (
              <div key={item.name} className="flex items-center gap-1.5">
                <span
                  className="h-1.5 w-1.5 shrink-0 rounded-full"
                  style={{ backgroundColor: item.color }}
                />
                <div className="min-w-0">
                  <p className="truncate text-[11px] font-medium capitalize text-slate-700 dark:text-slate-300">
                    {item.name}
                  </p>
                  <p className="text-[10px] font-semibold text-slate-900 dark:text-slate-100">
                    {item.value}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ── Lower Section: Recent Orders & Low Stock Alerts ────────────────── */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1.4fr_1fr]">
        {/* Left: Recent Orders Table */}
        <div className="flex flex-col rounded-xl border border-slate-200/80 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900 sm:p-5">
          <div className="flex items-center justify-between pb-3">
            <h2 className="text-sm font-bold tracking-tight text-slate-900 dark:text-slate-100 sm:text-base">
              Recent Orders
            </h2>
            <Link
              to="/admin/orders"
              className="inline-flex items-center gap-0.5 text-xs font-semibold text-champagne-gold transition-colors hover:text-amber-600 dark:hover:text-amber-400"
            >
              <span>View all</span>
              <ArrowUpRight size={13} />
            </Link>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:border-slate-800 dark:text-slate-500">
                  <th className="pb-2.5 pr-3 font-semibold">Order</th>
                  <th className="pb-2.5 pr-3 font-semibold">Customer</th>
                  <th className="pb-2.5 pr-3 font-semibold">Date</th>
                  <th className="pb-2.5 pr-3 font-semibold">Status</th>
                  <th className="pb-2.5 text-right font-semibold">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                {recentOrders.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-6 text-center text-slate-500">
                      No recent orders.
                    </td>
                  </tr>
                ) : (
                  recentOrders.slice(0, 5).map((order) => {
                    const initials =
                      order.customer?.name
                        ?.split(' ')
                        .map((n) => n[0])
                        .join('')
                        .toUpperCase()
                        .slice(0, 2) || 'CU'

                    return (
                      <tr
                        key={order.id}
                        className="group transition-colors hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                      >
                        <td className="py-2.5 pr-3 font-medium text-slate-900 dark:text-slate-100">
                          <Link
                            to={`/admin/orders`}
                            className="transition-colors hover:text-champagne-gold"
                          >
                            {order.number}
                          </Link>
                        </td>
                        <td className="py-2.5 pr-3 text-slate-600 dark:text-slate-300">
                          <div className="flex items-center gap-1.5">
                            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-slate-100 text-[9px] font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                              {initials}
                            </span>
                            <span className="truncate max-w-[130px]" title={order.customer?.name}>
                              {order.customer?.name || 'Customer'}
                            </span>
                          </div>
                        </td>
                        <td className="py-2.5 pr-3 whitespace-nowrap text-slate-500 dark:text-slate-400">
                          {formatDate(order.createdAt)}
                        </td>
                        <td className="py-2.5 pr-3">
                          <Badge
                            variant={getStatusBadgeVariant(order.status)}
                            className="px-2 py-0.5 text-[9px] tracking-wider"
                          >
                            {order.status}
                          </Badge>
                        </td>
                        <td className="py-2.5 text-right font-semibold text-slate-900 dark:text-slate-100">
                          {formatCurrency(order.total)}
                        </td>
                      </tr>
                    )
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right: Low Stock Restock Alerts */}
        <div className="flex flex-col rounded-xl border border-slate-200/80 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900 sm:p-5">
          <div className="flex items-center justify-between pb-3">
            <h2 className="text-sm font-bold tracking-tight text-slate-900 dark:text-slate-100 sm:text-base">
              Low Stock Alerts
            </h2>
            <Link
              to="/admin/inventory"
              className="inline-flex items-center gap-0.5 text-xs font-semibold text-champagne-gold transition-colors hover:text-amber-600 dark:hover:text-amber-400"
            >
              <span>Manage</span>
              <ArrowUpRight size={13} />
            </Link>
          </div>

          <div className="flex flex-col divide-y divide-slate-100 dark:divide-slate-800/60">
            {lowStockProducts.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-6 text-center">
                <CheckCircle2 size={24} className="text-emerald-500" />
                <p className="mt-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200">
                  Inventory Healthy
                </p>
              </div>
            ) : (
              lowStockProducts.slice(0, 5).map((product) => (
                <div
                  key={product.id}
                  className="flex items-center justify-between py-2 transition-colors hover:bg-slate-50/50 dark:hover:bg-slate-800/30"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="h-8 w-8 shrink-0 overflow-hidden rounded-lg border border-slate-200/80 bg-slate-50 dark:border-slate-800 dark:bg-slate-800">
                      <SmartImage
                        src={product.imageUrl}
                        alt={product.name}
                        className="h-full w-full object-cover"
                      />
                    </div>
                    <div className="min-w-0">
                      <p
                        className="truncate text-xs font-semibold text-slate-900 dark:text-slate-100"
                        title={product.name}
                      >
                        {product.name}
                      </p>
                      <p className="text-[10px] text-slate-500 dark:text-slate-400">
                        {product.category || 'Perfume'}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center pl-2">
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-700 dark:bg-amber-950/40 dark:text-amber-400">
                      <AlertTriangle size={9} className="shrink-0" />
                      {product.stock} left
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
