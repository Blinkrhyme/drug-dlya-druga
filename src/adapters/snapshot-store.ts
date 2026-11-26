import type { DemoState } from '../domain/core-model'
import type { LoadedSnapshot, SnapshotStore } from '../domain/ports'
import { decodeSnapshot, encodeSnapshot } from '../domain/snapshots'

export interface KeyValueStorage {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
}
export const businessStateKey = 'drug-dlya-druga:business'
export const recoveryBackupKey = `${businessStateKey}:recovery-backup`

export function createMemorySnapshotStore(seed: () => DemoState): SnapshotStore {
  let state = seed()
  return {
    async load() {
      return {
        state: structuredClone(state),
        source: 'fresh',
        storageMode: 'memory',
        warning: 'Состояние сохраняется только в памяти этого экземпляра демо.',
      }
    },
    async save(next) {
      state = decodeSnapshot(encodeSnapshot(next)).state
    },
  }
}

export function createBrowserSnapshotStore(
  getStorage: () => KeyValueStorage,
  seed: () => DemoState,
): SnapshotStore {
  let storage: KeyValueStorage | undefined
  let memory = false
  let memoryState = seed()
  return {
    async load(): Promise<LoadedSnapshot> {
      try {
        storage = getStorage()
        const raw = storage.getItem(businessStateKey)
        if (raw === null) {
          storage.setItem(businessStateKey, encodeSnapshot(memoryState))
          return {
            state: structuredClone(memoryState),
            source: 'fresh',
            storageMode: 'persistent',
            warning: null,
          }
        }
        let decoded: ReturnType<typeof decodeSnapshot>
        try {
          decoded = decodeSnapshot(raw)
        } catch {
          storage.setItem(recoveryBackupKey, raw)
          storage.setItem(businessStateKey, encodeSnapshot(memoryState))
          return {
            state: structuredClone(memoryState),
            source: 'recovered',
            storageMode: 'persistent',
            warning: 'Некорректный снимок сохранён как backup. Восстановлен начальный сценарий.',
          }
        }
        memoryState = decoded.state
        if (decoded.migrated) storage.setItem(businessStateKey, encodeSnapshot(decoded.state))
        return {
          state: structuredClone(decoded.state),
          source: decoded.migrated ? 'migrated' : 'loaded',
          storageMode: 'persistent',
          warning: null,
        }
      } catch {
        memory = true
        return {
          state: structuredClone(memoryState),
          source: 'fresh',
          storageMode: 'memory',
          warning:
            'Хранилище недоступно. Демо работает в памяти, изменения не переживут перезагрузку.',
        }
      }
    },
    async save(next) {
      const serialized = encodeSnapshot(next)
      if (memory) {
        memoryState = decodeSnapshot(serialized).state
        return
      }
      if (!storage) throw new Error('Сначала загрузите хранилище')
      storage.setItem(businessStateKey, serialized)
    },
  }
}
