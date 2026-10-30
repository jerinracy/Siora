import { QueryKey, useQuery, type UseQueryOptions } from '@tanstack/react-query'

interface ApiQueryOptions<T> {
  queryKey: QueryKey
  queryFn: () => Promise<T>
  enabled?: boolean
  /** Keep the previous page/filter result visible while the next one loads. */
  keepPreviousData?: boolean
}

export function useApiQuery<T>({
  queryKey,
  queryFn,
  enabled = true,
  keepPreviousData = false,
}: ApiQueryOptions<T>) {
  const options: UseQueryOptions<T> = {
    queryKey,
    queryFn,
    enabled,
    retry: 1,
  }

  // Assigned after the options object is built so the placeholder function
  // cannot influence inference of `T` at the call site.
  if (keepPreviousData) {
    options.placeholderData = ((previousData: T | undefined) => previousData) as
      UseQueryOptions<T>['placeholderData']
  }

  return useQuery(options)
}
