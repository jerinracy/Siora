import { DashboardMetric, Order, Product } from '../../types/models'
import { api } from '../axios'
import { endpoints } from '../endpoints'
import { mapDashboardSummary } from '../mappers'

export interface DashboardSummary {
  metrics: DashboardMetric[]
  revenueSeries: Array<{ name: string; revenue: number; orders: number }>
  statusBreakdown: Array<{ name: string; value: number; color: string }>
  lowStockProducts: Product[]
  recentOrders: Order[]
}

export const DashboardService = {
  getSummary: async (): Promise<DashboardSummary> => {
    const { data } = await api.get(endpoints.dashboardSummary)
    return mapDashboardSummary(data)
  },
}
