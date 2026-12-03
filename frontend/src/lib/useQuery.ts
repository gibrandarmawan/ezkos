import { useCallback, useEffect, useState } from 'react'

export interface QueryResult<T> {
  data: T | null
  loading: boolean
  error: string | null
  reload: () => Promise<void>
  setData: (data: T) => void
}

/**
 * Small data-loading hook. `load` is re-run whenever `deps` change (and on
 * `reload()`), which is enough for this dashboard — no cache layer needed.
 */
export function useQuery<T>(load: () => Promise<T>, deps: unknown[] = []): QueryResult<T> {
  const [data, setData] = useState<T | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const run = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      setData(await load())
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Terjadi kesalahan')
    } finally {
      setLoading(false)
    }
  }, deps)

  useEffect(() => {
    void run()
  }, [run])

  return { data, loading, error, reload: run, setData }
}
