import type { DemoState } from './core-model'
import { assertState } from './invariants'
import { requireRule } from './rules'

export const snapshotVersion = 2 as const
export interface SnapshotV2 {
  schemaVersion: 2
  state: DemoState
}
export interface SnapshotV1 {
  schemaVersion: 1
  data: Omit<DemoState, 'receipts'> & { processedCommands: DemoState['receipts'] }
}

export function encodeSnapshot(state: DemoState): string {
  return JSON.stringify({
    schemaVersion: snapshotVersion,
    state: assertState(state),
  } satisfies SnapshotV2)
}
export function decodeSnapshot(raw: string): { state: DemoState; migrated: boolean } {
  const value: unknown = JSON.parse(raw)
  requireRule(
    typeof value === 'object' && value !== null && 'schemaVersion' in value,
    'invalid_input',
    'Неизвестная схема хранилища',
  )
  if (value.schemaVersion === 2) {
    requireRule(
      'state' in value && Object.keys(value).length === 2,
      'invalid_input',
      'Неверный снимок v2',
    )
    return { state: assertState(value.state), migrated: false }
  }
  requireRule(
    value.schemaVersion === 1 && 'data' in value && Object.keys(value).length === 2,
    'invalid_input',
    'Миграция этой версии не поддерживается',
  )
  const data = value.data
  requireRule(
    typeof data === 'object' &&
      data !== null &&
      'processedCommands' in data &&
      !('receipts' in data),
    'invalid_input',
    'Неверный снимок v1',
  )
  const { processedCommands, ...rest } = data
  return { state: assertState({ ...rest, receipts: processedCommands }), migrated: true }
}
