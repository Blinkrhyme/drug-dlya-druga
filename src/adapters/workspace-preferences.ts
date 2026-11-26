import type { ResidualPolicy } from '../domain/model'
import type { SelectionLine } from '../domain/core-model'

export interface WorkspacePreferences {
  version: 1
  selection: SelectionLine[]
  residualPolicy: ResidualPolicy
  recipientId: string
  donorId: string
  storeId: string
  tourSession: string | null
  tourCodeSeen: boolean
  tourRepeatRejected: boolean
}
export const workspaceKey = 'drug-dlya-druga:workspace:v1'
export function emptyWorkspace(): WorkspacePreferences {
  return {
    version: 1,
    selection: [],
    residualPolicy: 'next_help',
    recipientId: 'recipient-3',
    donorId: 'donor-1',
    storeId: 'store-1',
    tourSession: null,
    tourCodeSeen: false,
    tourRepeatRejected: false,
  }
}
export function readWorkspace(
  getStorage: () => Pick<Storage, 'getItem'> = () => window.localStorage,
): WorkspacePreferences {
  try {
    const value: unknown = JSON.parse(getStorage().getItem(workspaceKey) ?? 'null')
    if (!value || typeof value !== 'object') return emptyWorkspace()
    const data = value as WorkspacePreferences
    if (
      data.version !== 1 ||
      !['recipient-1', 'recipient-2', 'recipient-3'].includes(data.recipientId) ||
      !['donor-1', 'donor-2'].includes(data.donorId) ||
      !['store-1', 'store-2', 'store-3'].includes(data.storeId) ||
      !['next_help', 'fund_program', 'refund'].includes(data.residualPolicy) ||
      !Array.isArray(data.selection) ||
      data.selection.length > 200 ||
      !data.selection.every(
        (line) =>
          typeof line.requestId === 'string' &&
          typeof line.itemId === 'string' &&
          Number.isSafeInteger(line.quantity) &&
          line.quantity > 0 &&
          line.quantity <= 10,
      ) ||
      (data.tourSession !== null &&
        (typeof data.tourSession !== 'string' || !/^[a-zA-Z0-9-]{1,45}$/.test(data.tourSession))) ||
      typeof data.tourCodeSeen !== 'boolean' ||
      typeof data.tourRepeatRejected !== 'boolean'
    )
      return emptyWorkspace()
    return { ...emptyWorkspace(), ...data }
  } catch {
    return emptyWorkspace()
  }
}
export function saveWorkspace(
  value: WorkspacePreferences,
  getStorage: () => Pick<Storage, 'setItem'> = () => window.localStorage,
): boolean {
  try {
    getStorage().setItem(workspaceKey, JSON.stringify(value))
    return true
  } catch {
    return false
  }
}
