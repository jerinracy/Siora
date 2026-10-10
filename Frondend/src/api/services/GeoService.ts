import { DivisionOption } from '../../types/models'
import { api } from '../axios'
import { endpoints } from '../endpoints'

export const GeoService = {
  /** Official Bangladesh divisions and their districts. */
  getDivisions: async (): Promise<DivisionOption[]> => {
    const { data } = await api.get(endpoints.geoDivisions)
    return (data?.divisions ?? []).map((division: any) => ({
      name: division.name ?? '',
      districts: division.districts ?? [],
    }))
  },
}