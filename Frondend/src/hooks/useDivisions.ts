import { GeoService } from '../api/services/GeoService'
import { DivisionOption } from '../types/models'
import { useApiQuery } from './useApiQuery'

/**
 * Divisions and their districts, from the backend taxonomy.
 *
 * The API is the single source of truth for the 8 divisions and 64 districts so
 * the dropdowns can never drift from what the backend validates.
 */
export function useDivisions(enabled: boolean = true) {
  const query = useApiQuery<DivisionOption[]>({
    queryKey: ['geo', 'divisions'],
    queryFn: () => GeoService.getDivisions(),
    enabled,
  })

  return {
    divisions: query.data ?? [],
    isLoading: query.isLoading,
    isError: query.isError,
    error: query.isError
      ? 'Could not load the division list. Check your connection and retry.'
      : null,
    refetch: () => void query.refetch(),
  }
}