import type { RequestStatus } from '../domain/model'
export function dateLabel(value: string) {
  return new Intl.DateTimeFormat('ru-RU', {
    day: 'numeric',
    month: 'long',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Europe/Moscow',
  }).format(new Date(value))
}
export function parseRubles(value: string): number {
  if (!/^\d+([.,]\d{1,2})?$/.test(value)) return NaN
  const [whole = '0', fraction = ''] = value.replace(',', '.').split('.')
  return Number(whole) * 100 + Number(fraction.padEnd(2, '0'))
}
export { referenceLabel } from '../ui/format'

export const statusLabels: Record<
  RequestStatus | 'created' | 'assembling' | 'ready' | 'issued' | 'cancelled',
  string
> = {
  draft: 'Черновик',
  review: 'На проверке',
  published: 'Сбор открыт',
  funding: 'Финансируется',
  fulfillable: 'Готова к исполнению',
  ordered: 'Заказ оформлен',
  expired: 'Срок сбора истёк',
  fulfilled: 'Получено',
  partially_fulfilled: 'Частично получено',
  closed: 'Сбор закрыт',
  rejected: 'Заявка отклонена',
  created: 'Создан',
  assembling: 'Собирается',
  ready: 'Готов к выдаче',
  issued: 'Выдан',
  cancelled: 'Отменён',
}
