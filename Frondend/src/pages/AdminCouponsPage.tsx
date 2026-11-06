import { useMemo, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import {
  Award,
  CheckCircle2,
  Clock,
  Percent,
  Plus,
  Search,
  Tag,
  X,
} from 'lucide-react'
import { AddCouponModal, Coupon, getCouponDisplayStatus } from '../components/admin/AddCouponModal'
import { Badge } from '../components/ui/Badge'
import { LoadingState, StateView } from '../components/common/StateView'
import { useApiQuery } from '../hooks/useApiQuery'
import { CouponService } from '../api/services/CouponService'
import { AdminPageHeader } from '../components/admin/AdminPageHeader'
import { AdminStatCard } from '../components/admin/AdminStatCard'

export function AdminCouponsPage() {
  const queryClient = useQueryClient()
  const couponsQuery = useApiQuery({
    queryKey: ['admin', 'coupons'],
    queryFn: () => CouponService.getAll(),
  })
  const [search, setSearch] = useState('')
  const [couponModalOpen, setCouponModalOpen] = useState(false)

  const createMutation = useMutation({
    mutationFn: (coupon: Omit<Coupon, 'id'>) => CouponService.create(coupon),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['admin', 'coupons'] }),
  })

  const coupons = couponsQuery.data ?? []

  const filteredCoupons = useMemo(
    () =>
      coupons.filter(
        (coupon) =>
          coupon.code.toLowerCase().includes(search.toLowerCase()) ||
          coupon.discount.toLowerCase().includes(search.toLowerCase())
      ),
    [coupons, search]
  )

  const activeCount = useMemo(
    () => coupons.filter((coupon) => getCouponDisplayStatus(coupon) === 'Active').length,
    [coupons]
  )

  const expiredCount = useMemo(
    () => coupons.filter((coupon) => getCouponDisplayStatus(coupon) === 'Expired').length,
    [coupons]
  )

  const topCoupon = useMemo(() => {
    return [...coupons].sort((a, b) => {
      const aUses = Number(a.uses.split('/')[0]?.trim() ?? 0)
      const bUses = Number(b.uses.split('/')[0]?.trim() ?? 0)
      return bUses - aUses
    })[0]
  }, [coupons])

  const handleAddCoupon = async (coupon: Coupon) => {
    await createMutation.mutateAsync({
      code: coupon.code,
      discount: coupon.discount,
      type: coupon.type,
      uses: coupon.uses,
      activeDate: coupon.activeDate,
      expiry: coupon.expiry,
      status: coupon.status,
    })
  }

  if (couponsQuery.isLoading) {
    return <LoadingState />
  }

  if (couponsQuery.isError) {
    return (
      <StateView
        title="Could not load coupons"
        description="Unable to load coupons from the API."
        actionLabel="Retry"
        onAction={() => void couponsQuery.refetch()}
        icon="error"
      />
    )
  }

  return (
    <div className="mx-auto flex max-w-container-max flex-col gap-4 pb-8">
      {/* ── Page Header (Clean, no hint text) ─────────────────────────────── */}
      <AdminPageHeader eyebrow="Promotions" title="Discounts">
        <button
          type="button"
          onClick={() => setCouponModalOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-slate-200"
        >
          <Plus size={15} />
          <span>New Coupon</span>
        </button>
      </AdminPageHeader>

      {/* ── Prominent KPI Cards ───────────────────────────────────────────── */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <AdminStatCard
          label="Total Coupons"
          value={coupons.length}
          variant="purple"
          icon={<Tag />}
        />
        <AdminStatCard
          label="Active Coupons"
          value={activeCount}
          variant="green"
          icon={<CheckCircle2 />}
        />
        <AdminStatCard
          label="Expired"
          value={expiredCount}
          variant="peach"
          icon={<Clock />}
        />
        <AdminStatCard
          label="Top Performer"
          value={topCoupon?.code || '—'}
          variant="gold"
          icon={<Award />}
        />
      </div>

      {/* ── Search & Filter Bar ───────────────────────────────────────────── */}
      <div className="flex flex-col gap-2 rounded-xl border border-slate-200/80 bg-white p-3 shadow-xs dark:border-slate-800 dark:bg-slate-900 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 sm:max-w-md">
          <Search
            size={15}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
          />
          <input
            type="text"
            placeholder="Search coupons by code or discount percentage..."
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
          Showing <span className="font-semibold text-slate-900 dark:text-slate-100">{filteredCoupons.length}</span> of {coupons.length} coupons
        </p>
      </div>

      {/* ── Coupons Grid / Table ─────────────────────────────────────────── */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1.5fr_1fr]">
        {/* Left: Coupons List */}
        <div className="flex flex-col rounded-xl border border-slate-200/80 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900 sm:p-5">
          <h2 className="text-sm font-bold tracking-tight text-slate-900 dark:text-slate-100 sm:text-base pb-3 border-b border-slate-100 dark:border-slate-800">
            Promotional Coupons
          </h2>

          <div className="divide-y divide-slate-100 dark:divide-slate-800/60 mt-2">
            {filteredCoupons.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-500">
                No promotional coupons found.
              </div>
            ) : (
              filteredCoupons.map((coupon) => {
                const displayStatus = getCouponDisplayStatus(coupon)
                return (
                  <div
                    key={coupon.id}
                    className="flex flex-col gap-2.5 py-3 transition-colors hover:bg-slate-50/50 dark:hover:bg-slate-800/30 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-sm font-bold tracking-wider text-slate-900 dark:text-slate-100">
                          {coupon.code}
                        </span>
                        <Badge
                          variant={
                            displayStatus === 'Active'
                              ? 'success'
                              : displayStatus === 'Inactive'
                                ? 'warning'
                                : 'danger'
                          }
                          className="px-2 py-0.2 text-[9px] tracking-wider"
                        >
                          {displayStatus}
                        </Badge>
                      </div>
                      <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                        {coupon.type} · Active {coupon.activeDate} to {coupon.expiry}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="inline-flex rounded-lg bg-champagne-gold/15 px-2.5 py-1 text-xs font-bold text-champagne-gold">
                        {coupon.discount}
                      </span>
                      <span className="inline-flex rounded-lg bg-slate-100 px-2 py-1 text-[11px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                        {coupon.uses} uses
                      </span>
                    </div>
                  </div>
                )
              })
            )}
          </div>
        </div>

        {/* Right: Usage Insights */}
        <div className="flex flex-col rounded-xl border border-slate-200/80 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900 sm:p-5">
          <h2 className="text-sm font-bold tracking-tight text-slate-900 dark:text-slate-100 sm:text-base pb-3 border-b border-slate-100 dark:border-slate-800">
            Redemption Insights
          </h2>

          <div className="mt-4 flex flex-col gap-3">
            {/* Top Coupon Card */}
            <div className="rounded-xl border border-slate-200/80 bg-slate-50/80 p-3.5 dark:border-slate-800 dark:bg-slate-800/50">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Top Performing Coupon
              </span>
              <div className="mt-1.5 flex items-center justify-between">
                <div>
                  <p className="font-mono text-base font-bold text-slate-900 dark:text-slate-100">
                    {topCoupon?.code ?? '—'}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Redeemed {topCoupon?.uses.split('/')[0]?.trim() ?? '0'} times
                  </p>
                </div>
                {topCoupon && (
                  <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">
                    {getCouponDisplayStatus(topCoupon)}
                  </span>
                )}
              </div>
            </div>

            {/* Availability Summary */}
            <div className="rounded-xl border border-slate-200/80 bg-slate-50/80 p-3.5 dark:border-slate-800 dark:bg-slate-800/50">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Campaign Health
              </span>
              <div className="mt-1.5 flex items-center justify-between">
                <div>
                  <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    {activeCount} Active Coupons
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {expiredCount} past expiration date
                  </p>
                </div>
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-300">
                  <Percent size={16} />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <AddCouponModal
        open={couponModalOpen}
        onClose={() => setCouponModalOpen(false)}
        onSubmit={(coupon) => void handleAddCoupon(coupon)}
        existingCoupons={coupons}
      />
    </div>
  )
}
