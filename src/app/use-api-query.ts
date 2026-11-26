import { useEffect, useState } from 'react'
import type { AidApplicationPort } from '../domain/ports'
import type { Result } from '../domain/core-model'
import { useBusiness } from './business-context'

export function unwrap<T>(result: Result<T>): T {
  if (!result.ok) throw new Error(result.error.message)
  return result.value
}
export function useApiQuery<T>(loader: (api: AidApplicationPort) => Promise<T>) {
  const { api, revision } = useBusiness()
  const [attempt, setAttempt] = useState(0)
  const [state, setState] = useState<{
    loader: typeof loader
    revision: number
    value?: T
    error?: string
  } | null>(null)
  useEffect(() => {
    let active = true
    void loader(api)
      .then((value) => {
        if (active) setState({ loader, revision, value })
      })
      .catch((error: unknown) => {
        if (active)
          setState({
            loader,
            revision,
            error: error instanceof Error ? error.message : 'Не удалось получить данные',
          })
      })
    return () => {
      active = false
    }
  }, [api, revision, loader, attempt])
  const current = state?.loader === loader ? state : null
  return {
    data: current?.value,
    error: current?.error,
    loading: current === null || current.revision !== revision,
    retry: () => setAttempt((value) => value + 1),
  }
}
