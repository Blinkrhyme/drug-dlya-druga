import { createContext, useContext } from 'react'
import type { Role } from '../domain/model'

export const roleLabels: Record<Role, string> = {
  donor: 'Благотворитель',
  recipient: 'Получатель',
  fund: 'Фонд',
  partner: 'Партнёрская организация',
  store: 'Магазин',
}
export const roleHome: Record<Role, string> = {
  donor: '/browse',
  recipient: '/requests',
  fund: '/moderation',
  partner: '/moderation',
  store: '/store/orders',
}
export interface DemoContextValue {
  role: Role
  setRole: (role: Role) => void
  reset: () => void
  storageAvailable: boolean
  resetVersion: number
  message: string
}
export const DemoContext = createContext<DemoContextValue | null>(null)
export function useDemo() {
  const value = useContext(DemoContext)
  if (!value) throw new Error('DemoProvider отсутствует')
  return value
}
