import { createContext, useContext } from 'react'
import type { Actor, Result } from '../domain/core-model'
import type { Action } from '../domain/commands'
import type { AidApplicationPort, CommandOutcome } from '../domain/ports'
import type { WorkspacePreferences } from '../adapters/workspace-preferences'

export interface BusinessContextValue {
  api: AidApplicationPort
  revision: number
  actor: Actor
  ui: WorkspacePreferences
  patchUI: (patch: Partial<WorkspacePreferences>) => void
  run: (action: Action, actor?: Actor, commandId?: string) => Promise<Result<CommandOutcome>>
  refresh: () => Promise<void>
  reset: () => Promise<boolean>
  busy: boolean
  workflow: <T>(operation: () => Promise<T>) => Promise<T>
  feedback: { text: string; error: boolean } | null
  clearFeedback: () => void
  storageWarning: string | null
}
export const BusinessContext = createContext<BusinessContextValue | null>(null)
export function useBusiness() {
  const context = useContext(BusinessContext)
  if (!context) throw new Error('BusinessProvider отсутствует')
  return context
}
