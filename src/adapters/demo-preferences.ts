import { roles, type Role } from '../domain/model'

export interface DemoPreferences {
  version: 1
  role: Role
}
export interface PreferenceStore {
  read(): { value: DemoPreferences; available: boolean }
  write(value: DemoPreferences): boolean
}
export const preferenceKey = 'drug-dlya-druga:preferences:v1'
export const defaultPreferences: DemoPreferences = { version: 1, role: 'donor' }

export function createPreferenceStore(
  getStorage: () => Pick<Storage, 'getItem' | 'setItem'>,
): PreferenceStore {
  return {
    read() {
      try {
        const raw = getStorage().getItem(preferenceKey)
        if (!raw) return { value: { ...defaultPreferences }, available: true }
        const value: unknown = JSON.parse(raw)
        if (
          typeof value === 'object' &&
          value !== null &&
          'version' in value &&
          value.version === 1 &&
          'role' in value &&
          roles.some((role) => role === value.role)
        ) {
          return { value: { version: 1, role: value.role as Role }, available: true }
        }
        return { value: { ...defaultPreferences }, available: true }
      } catch {
        // Синтаксически некорректный JSON и недоступный storage не мешают запуску.
        return { value: { ...defaultPreferences }, available: false }
      }
    },
    write(value) {
      try {
        getStorage().setItem(preferenceKey, JSON.stringify(value))
        return true
      } catch {
        return false
      }
    },
  }
}
