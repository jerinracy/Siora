import {
  Bike,
  CheckCircle2,
  Clock,
  Cog,
  MapPin,
  Navigation,
  PackageCheck,
  ShoppingBag,
  Truck,
  XCircle,
} from 'lucide-react'
import {
  getOrderStepIndex,
  orderStatusHint,
  ORDER_TIMELINE_STEPS,
} from '../../utils/orderStatus'
import type { OrderStatus } from '../../types/models'

interface OrderTimelineProps {
  status: OrderStatus
  createdAt?: string
  className?: string
}

const STEP_ICONS = [
  ShoppingBag,    // 1. Order Placed
  Cog,            // 2. Processing
  PackageCheck,   // 3. Packaging
  Truck,          // 4. Shipped
  Navigation,     // 5. In Transit
  Bike,           // 6. Out for Delivery
  CheckCircle2,   // 7. Delivered
]

export function OrderTimeline({ status, createdAt, className = '' }: OrderTimelineProps) {
  const currentStep = getOrderStepIndex(status)
  const isCanceled = status === 'Canceled' || status === 'Refunded'

  return (
    <div
      className={`rounded-2xl border border-[#ece4d6] bg-white p-5 md:p-6 shadow-[0_2px_12px_rgba(17,17,17,0.03)] dark:border-slate-800 dark:bg-slate-950 ${className}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#f1ebe0] pb-4 dark:border-slate-800">
        <div>
          <p className="text-[10.5px] font-semibold uppercase tracking-[0.2em] text-[#8c734b] dark:text-[#c4a977]">
            Fulfillment Tracking
          </p>
          <h3 className="mt-0.5 text-base md:text-lg font-semibold tracking-tight text-onyx-black dark:text-slate-100">
            Order Progress Timeline
          </h3>
        </div>

        <div className="flex items-center gap-2">
          {isCanceled ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-red-200 bg-red-50 px-3 py-1 text-xs font-semibold text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-400">
              <XCircle size={14} />
              {status === 'Refunded' ? 'Order Refunded' : 'Order Cancelled'}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-champagne-gold/30 bg-champagne-gold/10 px-3 py-1 text-xs font-semibold text-[#8a6d24] dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-amber-400 opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-amber-500" />
              </span>
              Step {currentStep} of 7 &middot; {status}
            </span>
          )}
        </div>
      </div>

      {isCanceled ? (
        <div className="mt-5 rounded-xl border border-red-200 bg-red-50/70 p-4 dark:border-red-900/40 dark:bg-red-950/20">
          <div className="flex items-start gap-3">
            <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600 dark:text-red-400" />
            <div>
              <p className="text-sm font-semibold text-red-900 dark:text-red-300">
                Fulfillment Stopped
              </p>
              <p className="mt-1 text-xs leading-relaxed text-red-700 dark:text-red-400">
                {orderStatusHint(status)} This order was withdrawn and is no longer proceeding through the fulfillment pipeline.
              </p>
            </div>
          </div>
        </div>
      ) : (
        <>
          {/* Desktop Stepper */}
          <div className="hidden lg:block mt-8 mb-3 px-2">
            <div className="relative flex items-start justify-between">
              {/* Connector line behind all nodes */}
              <div
                aria-hidden="true"
                className="absolute top-5 left-6 right-6 h-[2px] bg-stone-200 dark:bg-slate-800 -z-0"
              />
              {/* Active filled line */}
              <div
                aria-hidden="true"
                className="absolute top-5 left-6 h-[2px] bg-[#a8843f] transition-all duration-500 -z-0"
                style={{
                  width: `${Math.min(100, Math.max(0, ((currentStep - 1) / (ORDER_TIMELINE_STEPS.length - 1)) * 100))}%`,
                }}
              />

              {ORDER_TIMELINE_STEPS.map((stepInfo, index) => {
                const Icon = STEP_ICONS[index] || Clock
                const isCompleted = stepInfo.step < currentStep
                const isCurrent = stepInfo.step === currentStep
                const isUpcoming = stepInfo.step > currentStep

                return (
                  <div
                    key={stepInfo.step}
                    className="relative z-10 flex flex-col items-center text-center group"
                    style={{ width: `${100 / ORDER_TIMELINE_STEPS.length}%` }}
                  >
                    <div
                      className={`flex h-10 w-10 items-center justify-center rounded-full transition-all duration-300 ${
                        isCompleted
                          ? 'bg-[#a8843f] text-white shadow-sm'
                          : isCurrent
                          ? 'bg-onyx-black text-white ring-4 ring-[#a8843f]/30 dark:bg-amber-400 dark:text-slate-950 dark:ring-amber-400/20 scale-110 shadow-md'
                          : 'border-2 border-stone-300 bg-white text-stone-400 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-500'
                      }`}
                    >
                      {isCompleted ? (
                        <CheckCircle2 size={18} className="stroke-[2.5]" />
                      ) : (
                        <Icon size={18} className="stroke-[2]" />
                      )}
                    </div>

                    <p
                      className={`mt-3 text-xs font-semibold tracking-tight transition-colors ${
                        isCurrent
                          ? 'text-[#8a6d24] dark:text-amber-300 font-bold'
                          : isCompleted
                          ? 'text-onyx-black dark:text-slate-100'
                          : 'text-stone-400 dark:text-slate-500'
                      }`}
                    >
                      {stepInfo.label}
                    </p>

                    <p className="mt-0.5 line-clamp-2 px-1 text-[11px] leading-tight text-stone-500 dark:text-slate-400">
                      {stepInfo.description}
                    </p>
                  </div>
                )
              })}
            </div>
          </div>

          {/* Mobile / Tablet Vertical Stepper */}
          <div className="lg:hidden mt-6 space-y-4">
            <div className="relative pl-6">
              {/* Vertical line connecting nodes */}
              <div
                aria-hidden="true"
                className="absolute top-4 bottom-4 left-3.5 w-[2px] bg-stone-200 dark:bg-slate-800"
              />

              <div className="space-y-5">
                {ORDER_TIMELINE_STEPS.map((stepInfo, index) => {
                  const Icon = STEP_ICONS[index] || Clock
                  const isCompleted = stepInfo.step < currentStep
                  const isCurrent = stepInfo.step === currentStep
                  const isUpcoming = stepInfo.step > currentStep

                  return (
                    <div key={stepInfo.step} className="relative flex items-start gap-3.5">
                      <div
                        className={`absolute -left-6 flex h-7 w-7 items-center justify-center rounded-full text-xs transition-all ${
                          isCompleted
                            ? 'bg-[#a8843f] text-white'
                            : isCurrent
                            ? 'bg-onyx-black text-white ring-4 ring-[#a8843f]/30 dark:bg-amber-400 dark:text-slate-950'
                            : 'border border-stone-300 bg-white text-stone-400 dark:border-slate-700 dark:bg-slate-900'
                        }`}
                      >
                        {isCompleted ? <CheckCircle2 size={14} /> : <Icon size={14} />}
                      </div>

                      <div className="min-w-0 flex-1 pt-0.5">
                        <div className="flex items-center justify-between gap-2">
                          <p
                            className={`text-xs font-semibold ${
                              isCurrent
                                ? 'text-[#8a6d24] dark:text-amber-300'
                                : isCompleted
                                ? 'text-onyx-black dark:text-slate-200'
                                : 'text-stone-400 dark:text-slate-500'
                            }`}
                          >
                            {stepInfo.step}. {stepInfo.label}
                          </p>
                          {isCurrent && (
                            <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                              Current
                            </span>
                          )}
                          {isCompleted && (
                            <span className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                              Completed
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-stone-500 dark:text-slate-400">
                          {stepInfo.description}
                        </p>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          </div>
        </>
      )}

      <div className="mt-4 pt-3 border-t border-[#f6efe4] dark:border-slate-800/80 flex flex-wrap items-center justify-between text-xs text-stone-500 dark:text-slate-400">
        <span>Current status: <strong className="text-onyx-black dark:text-slate-200">{status}</strong></span>
        {createdAt && <span>Placed: {new Date(createdAt).toLocaleDateString()}</span>}
      </div>
    </div>
  )
}

