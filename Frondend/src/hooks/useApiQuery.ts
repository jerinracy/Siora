import { QueryKey, useQuery } from '@tanstack/react-query'

interface ApiQueryOptions<T> {
  queryKey: QueryKey
  queryFn: () => Promise<T>
  enabled?: boolean
}

export function useApiQuery<T>({ queryKey, queryFn, enabled = true }: ApiQueryOptions<T>) {
  return useQuery({
    queryKey,
    queryFn,
    enabled,
    retry: 1,
  })
}
