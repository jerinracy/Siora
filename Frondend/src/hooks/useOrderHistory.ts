import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { isAxiosError } from 'axios'
import { useCallback } from 'react'
import { OrderService } from '../api/services/OrderService'
import type { Order } from '../types/models'

const HISTORY_KEY = ['account', 'orders'] as const

/** The customer cannot cancel an order once it stops being pending. */
function isConflict(error: unknown): boolean {
  return isAxiosError(error) && error.response?.status === 409
}

/**
 * The signed-in customer's order history, and the cancellation it drives.
 *
 * Both queries are keyed on the account, never on an id supplied by the caller,
 * and a successful cancellation patches the cached order in place before
 * invalidating the list - so the list can never show a status the details page
 * has just moved past.
 */
export function useOrderHistory() {
  const queryClient = useQueryClient()

  const listQuery = useQuery({
    queryKey: HISTORY_KEY,
    queryFn: () => OrderService.getMyOrders(),
    retry: 1,
  })

  const cancelMutation = useMutation({
    mutationFn: (orderId: Order['id']) => OrderService.cancelMyOrder(orderId),
    onSuccess: (updated) => {
      // Seed the detail cache from the authoritative response the API returned,
      // then let the list re-fetch so its row shows the new status too.
      queryClient.setQueryData(['account', 'order', String(updated.id)], updated)
      void queryClient.invalidateQueries({ queryKey: HISTORY_KEY })
    },
  })

  /** Re-read one order after a refusal, so the UI shows the status the backend holds. */
  const refreshOrder = useCallback(
    async (orderId: Order['id']) => {
      await queryClient.invalidateQueries({ queryKey: ['account', 'order', String(orderId)] })
    },
    [queryClient],
  )

  return {
    orders: listQuery.data ?? [],
    isLoading: listQuery.isLoading,
    isError: listQuery.isError,
    refetch: listQuery.refetch,
    cancelOrder: cancelMutation.mutateAsync,
    isCancelling: cancelMutation.isPending,
    cancelError: cancelMutation.error,
    isCancelConflict: isConflict(cancelMutation.error),
    resetCancel: cancelMutation.reset,
    refreshOrder,
  }
}