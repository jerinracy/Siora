import { useMemo, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { AddCouponModal, Coupon, getCouponDisplayStatus } from '../components/admin/AddCouponModal'
import { Badge } from '../components/ui/Badge'
import { LoadingState, StateView } from '../components/common/StateView'
import { useApiQuery } from '../hooks/useApiQuery'
import { CouponService } from '../api/services/CouponService'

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
    <div className="mx-auto max-w-container-max space-y-6">
      <div className="rounded-[32px] border border-slate-300 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-950">
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-sm uppercase tracking-[0.35em] text-slate-600 dark:text-slate-400">Promotions</p>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-950 dark:text-slate-100">Coupons & discount rules</h1>
          </div>
          <button
            type="button"
            onClick={() => setCouponModalOpen(true)}
            className="inline-flex h-12 items-center justify-center rounded-2xl bg-slate-950 px-5 text-sm font-semibold text-white transition hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-slate-200"
          >
            New coupon
          </button>
        </div>
      </div>

      <section className="grid gap-6 xl:grid-cols-[1.25fr_0.75fr]">
        <div className="rounded-[32px] border border-slate-300 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-950">
          <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-xl font-semibold text-slate-950 dark:text-slate-100">Active coupons</h2>
              <p className="text-sm text-slate-600 dark:text-slate-400">Manage usage rules and expiration for your promotional campaigns.</p>
            </div>
            <label className="block w-full max-w-xs">
              <input
                className="w-full rounded-2xl border border-slate-300 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-slate-400 focus:bg-white dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100 dark:focus:bg-slate-900 dark:focus:border-slate-700 dark:focus:text-slate-100"
                placeholder="Search coupons"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </label>
          </div>

          <div className="space-y-4">
            {filteredCoupons.map((coupon) => {
              const displayStatus = getCouponDisplayStatus(coupon)
              return (
                <div key={coupon.id} className="rounded-3xl border border-slate-300 bg-slate-50 p-5 dark:border-slate-800 dark:bg-slate-900">
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                    <div>
                      <p className="text-xs uppercase tracking-[0.35em] text-slate-600 dark:text-slate-400">Code</p>
                      <h3 className="mt-2 text-2xl font-semibold text-slate-950 dark:text-slate-100">{coupon.code}</h3>
                      <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                        {coupon.type} discount — active {coupon.activeDate} to {coupon.expiry}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                      <Badge
                        variant={
                          displayStatus === 'Active' ? 'success' : displayStatus === 'Inactive' ? 'warning' : 'danger'
                        }
                      >
                        {displayStatus}
                      </Badge>
                      <span className="rounded-full bg-slate-100 px-3 py-1 text-sm text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                        {coupon.discount}
                      </span>
                      <span className="rounded-full bg-slate-100 px-3 py-1 text-sm text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                        {coupon.uses}
                      </span>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        </div>

        <div className="rounded-[32px] border border-slate-300 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-950">
          <h2 className="text-xl font-semibold text-slate-950 dark:text-slate-100">Usage insights</h2>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">View coupon engagement and redemption patterns at a glance.</p>
          <div className="mt-6 space-y-4">
            <div className="rounded-3xl bg-slate-50 p-4 dark:bg-slate-900">
              <p className="text-sm text-slate-600 dark:text-slate-400">Top coupon</p>
              <div className="mt-3 flex items-center justify-between">
                <div>
                  <p className="text-lg font-semibold text-slate-950 dark:text-slate-100">{topCoupon?.code ?? '—'}</p>
                  <p className="text-sm text-slate-600 dark:text-slate-400">
                    Redeemed {topCoupon?.uses.split('/')[0]?.trim() ?? '0'} times
                  </p>
                </div>
                {topCoupon && (
                  <span className="rounded-full bg-emerald-100 px-3 py-1 text-sm text-emerald-700 dark:bg-emerald-200/20 dark:text-emerald-300">
                    {getCouponDisplayStatus(topCoupon)}
                  </span>
                )}
              </div>
            </div>
            <div className="rounded-3xl bg-slate-50 p-4 dark:bg-slate-900">
              <p className="text-sm text-slate-600 dark:text-slate-400">Availability</p>
              <div className="mt-3 flex items-center justify-between">
                <p className="text-lg font-semibold text-slate-950 dark:text-slate-100">{activeCount} active coupons</p>
                <p className="text-sm text-slate-600 dark:text-slate-400">{expiredCount} expired</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <AddCouponModal
        open={couponModalOpen}
        onClose={() => setCouponModalOpen(false)}
        onSubmit={(coupon) => void handleAddCoupon(coupon)}
        existingCoupons={coupons}
      />
    </div>
  )
}
