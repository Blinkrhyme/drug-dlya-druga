import { useState, type ReactNode } from 'react'
import {
  createPreferenceStore,
  defaultPreferences,
  type PreferenceStore,
} from '../adapters/demo-preferences'
import type { Role } from '../domain/model'
import { DemoContext, roleLabels } from './context'

const browserStore = createPreferenceStore(() => window.localStorage)
export function DemoProvider({
  children,
  store = browserStore,
}: {
  children: ReactNode
  store?: PreferenceStore
}) {
  const [initial] = useState(() => store.read())
  const [role, updateRole] = useState(initial.value.role)
  const [storageAvailable, setStorageAvailable] = useState(initial.available)
  const [resetVersion, setResetVersion] = useState(0)
  const [message, setMessage] = useState('')

  function setRole(nextRole: Role) {
    updateRole(nextRole)
    const saved = store.write({ version: 1, role: nextRole })
    setStorageAvailable(saved)
    setMessage(
      `Выбрана перспектива: ${roleLabels[nextRole]}.${saved ? '' : ' Сохранение недоступно.'}`,
    )
  }
  function reset() {
    updateRole(defaultPreferences.role)
    const saved = store.write({ ...defaultPreferences })
    setStorageAvailable(saved)
    setResetVersion((version) => version + 1)
    setMessage(`Демо сброшено к начальному состоянию.${saved ? '' : ' Сохранение недоступно.'}`)
  }
  return (
    <DemoContext value={{ role, setRole, reset, storageAvailable, resetVersion, message }}>
      {children}
    </DemoContext>
  )
}
