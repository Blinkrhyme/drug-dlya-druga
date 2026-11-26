import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { createBrowserDemoApplication } from '../demo/application'
import { useDemo } from '../demo/context'
import type { DemoApplicationPort } from '../domain/ports'
import type { Action } from '../domain/commands'
import type { Actor } from '../domain/core-model'
import { emptyWorkspace, readWorkspace, saveWorkspace } from '../adapters/workspace-preferences'
import { BusinessContext } from './business-context'
import { Button, Card, Notice } from '../ui/primitives'

let browserApplication: Promise<DemoApplicationPort> | undefined
function application() {
  return (browserApplication ??= createBrowserDemoApplication())
}
export function BusinessProvider({
  children,
  service,
}: {
  children: ReactNode
  service?: DemoApplicationPort
}) {
  const demo = useDemo()
  const [api, setApi] = useState<DemoApplicationPort | null>(service ?? null)
  const [startupError, setStartupError] = useState('')
  const [ui, setUI] = useState(() => readWorkspace())
  const uiRef = useRef(ui)
  const [revision, setRevision] = useState(0)
  const versionRef = useRef(0)
  const lock = useRef(false)
  const [busy, setBusy] = useState(false)
  const workflowLock = useRef(false)
  const [workflowBusy, setWorkflowBusy] = useState(false)
  const [feedback, setFeedback] = useState<{ text: string; error: boolean } | null>(null)
  const clearFeedback = useCallback(() => setFeedback(null), [])
  const [uiStorageError, setUIStorageError] = useState(false)
  useEffect(() => {
    let active = true
    void (service ? Promise.resolve(service) : application())
      .then(async (port) => {
        const version = await port.version()
        if (active) {
          versionRef.current = version
          setRevision(version)
          setApi(port)
        }
      })
      .catch(() => {
        if (active) setStartupError('Не удалось загрузить демонстрацию. Перезагрузите страницу.')
      })
    return () => {
      active = false
    }
  }, [service])
  const patchUI = useCallback((patch: Partial<typeof ui>) => {
    const next = { ...uiRef.current, ...patch }
    uiRef.current = next
    setUIStorageError(!saveWorkspace(next))
    setUI(next)
  }, [])
  async function workflow<T>(operation: () => Promise<T>): Promise<T> {
    if (workflowLock.current) throw new Error('Дождитесь завершения текущего шага.')
    workflowLock.current = true
    setWorkflowBusy(true)
    try {
      return await operation()
    } finally {
      workflowLock.current = false
      setWorkflowBusy(false)
    }
  }
  const actor = useMemo<Actor>(
    () => ({
      role: demo.role,
      userId:
        demo.role === 'recipient'
          ? ui.recipientId
          : demo.role === 'donor'
            ? ui.donorId
            : demo.role === 'store'
              ? `staff-${ui.storeId}`
              : `${demo.role}-1`,
    }),
    [demo.role, ui.recipientId, ui.donorId, ui.storeId],
  )
  async function refresh() {
    if (!api) return
    const version = await api.version()
    versionRef.current = version
    setRevision(version)
  }
  async function run(
    action: Action,
    overrideActor: Actor = actor,
    commandId: string = crypto.randomUUID(),
  ) {
    if (!api || lock.current)
      return {
        ok: false as const,
        error: {
          code: 'invalid_transition' as const,
          message: 'Дождитесь завершения текущей операции.',
        },
      }
    lock.current = true
    setBusy(true)
    setFeedback(null)
    try {
      const result = await api.execute({
        action,
        actor: overrideActor,
        commandId,
        expectedRevision: versionRef.current,
      })
      await refresh()
      if (!result.ok) setFeedback({ text: result.error.message, error: true })
      else setFeedback({ text: 'Изменения сохранены в демонстрации.', error: false })
      return result
    } catch {
      const error = {
        code: 'storage_unavailable' as const,
        message: 'Операция не завершена. Обновите данные и попробуйте снова.',
      }
      setFeedback({ text: error.message, error: true })
      return { ok: false as const, error }
    } finally {
      lock.current = false
      setBusy(false)
    }
  }
  async function reset() {
    if (!api || lock.current || workflowLock.current) return false
    lock.current = true
    setBusy(true)
    try {
      const result = await api.reset()
      if (!result.ok) {
        setFeedback({ text: result.error.message, error: true })
        return false
      }
      const clean = emptyWorkspace()
      setUIStorageError(!saveWorkspace(clean))
      uiRef.current = clean
      setUI(clean)
      demo.reset()
      await refresh()
      setFeedback({ text: 'Данные, выбор и все операции демо сброшены.', error: false })
      return true
    } finally {
      lock.current = false
      setBusy(false)
    }
  }
  if (startupError)
    return (
      <Card>
        <Notice tone="error">{startupError}</Notice>
        <Button onClick={() => window.location.reload()}>Перезагрузить</Button>
      </Card>
    )
  if (!api)
    return (
      <div className="standalone">
        <Notice live>Загружаем демонстрацию…</Notice>
      </div>
    )
  return (
    <BusinessContext
      value={{
        api,
        actor,
        revision,
        ui,
        patchUI,
        run,
        refresh,
        reset,
        busy: busy || workflowBusy,
        workflow,
        feedback,
        clearFeedback,
        storageWarning:
          api.recovery.warning ??
          (uiStorageError
            ? 'Настройки интерфейса не сохраняются. Бизнес-операции проверяются отдельно.'
            : null),
      }}
    >
      {children}
    </BusinessContext>
  )
}
