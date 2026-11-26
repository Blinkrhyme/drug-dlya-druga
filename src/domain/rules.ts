import type { Actor, DemoState, ErrorCode, ManagedRequest, User } from './core-model'
import { lineTotal, sumMoney } from './money'

export class RuleViolation extends Error {
  constructor(
    public code: ErrorCode,
    message: string,
  ) {
    super(message)
  }
}
export function requireRule(
  condition: unknown,
  code: ErrorCode,
  message: string,
): asserts condition {
  if (!condition) throw new RuleViolation(code, message)
}
export function positiveInteger(value: number, label: string) {
  requireRule(
    Number.isSafeInteger(value) && value > 0,
    'invalid_input',
    `${label}: ожидается положительное целое число`,
  )
}
export function timestamp(value: string): number {
  requireRule(
    typeof value === 'string' &&
      /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{3})?Z$/.test(value) &&
      Number.isFinite(Date.parse(value)),
    'invalid_input',
    'Ожидается время ISO UTC',
  )
  requireRule(
    new Date(value).toISOString().replace('.000Z', 'Z') === value.replace('.000Z', 'Z'),
    'invalid_input',
    'Несуществующая дата',
  )
  return Date.parse(value)
}
export function identifier(value: string) {
  requireRule(
    typeof value === 'string' &&
      /^[a-zA-Z0-9_-]{1,80}$/.test(value) &&
      !['__proto__', 'constructor', 'prototype'].includes(value),
    'invalid_input',
    'Некорректный идентификатор',
  )
}
export function reasonRequired(reason: string) {
  requireRule(
    typeof reason === 'string' && reason.trim().length >= 3 && reason.length <= 1000,
    'invalid_input',
    'Укажите причину от 3 до 1 000 символов',
  )
}
export function actorUser(state: DemoState, actor: Actor): User {
  const user = state.users.find((user) => user.id === actor.userId)
  requireRule(
    user && user.roles.includes(actor.role),
    'forbidden',
    'Перспектива недоступна этому демо-пользователю',
  )
  return user
}
export function requestById(state: DemoState, id: string): ManagedRequest {
  const request = state.requests.find((request) => request.id === id)
  requireRule(request, 'not_found', 'Заявка не найдена')
  return request
}
export function organizationAccess(state: DemoState, actor: Actor, request: ManagedRequest) {
  const user = actorUser(state, actor)
  requireRule(
    (actor.role === 'fund' || actor.role === 'partner') &&
      user.organizationId === request.organizationId &&
      (actor.role === 'fund' || user.assignedRequestIds.includes(request.id)),
    'forbidden',
    'Нет полномочий на эту заявку',
  )
}
export function storeAccess(state: DemoState, actor: Actor, storeId: string) {
  const user = actorUser(state, actor)
  requireRule(
    actor.role === 'store' && user.storeId === storeId,
    'forbidden',
    'Нет доступа к этому магазину',
  )
}
export function editAccess(state: DemoState, actor: Actor, request: ManagedRequest) {
  if (actor.role === 'recipient')
    requireRule(request.ownerId === actor.userId, 'forbidden', 'Это чужая заявка')
  else organizationAccess(state, actor, request)
}
export function requestTotal(request: ManagedRequest) {
  return sumMoney(
    request.items.map((item) => lineTotal(item.product.unitPriceKopecks, item.quantity)),
  )
}
export function verificationRule(state: DemoState, request: ManagedRequest) {
  return request.identityVerified
    ? request.needVerified
      ? state.rules.both
      : state.rules.identity
    : request.needVerified
      ? state.rules.need
      : state.rules.unverified
}
export const terminalStatuses = ['fulfilled', 'partially_fulfilled', 'closed', 'rejected'] as const
export function isTerminal(request: ManagedRequest) {
  return (terminalStatuses as readonly string[]).includes(request.status)
}
export function validateRequest(state: DemoState, request: ManagedRequest, allowEmpty = false) {
  requireRule(
    allowEmpty || request.items.length > 0,
    'invalid_input',
    'Заявка не должна быть пустой',
  )
  requireRule(request.items.length <= state.rules.maxLines, 'limit_exceeded', 'Слишком много строк')
  requireRule(
    new Set(request.items.map((item) => item.product.id)).size === request.items.length,
    'invalid_input',
    'Повторяющиеся товары',
  )
  let units = 0
  for (const item of request.items) {
    positiveInteger(item.quantity, 'Количество')
    positiveInteger(item.product.unitPriceKopecks, 'Цена')
    requireRule(
      item.quantity <= state.rules.maxQuantityPerLine,
      'limit_exceeded',
      'Превышено количество в строке',
    )
    requireRule(
      item.priority === 'essential' || item.priority === 'desirable',
      'invalid_input',
      'Некорректный приоритет',
    )
    requireRule(
      item.substituteIds.every(
        (id) =>
          id !== item.product.id && state.catalog.products.some((product) => product.id === id),
      ),
      'invalid_input',
      'Некорректные согласованные аналоги',
    )
    requireRule(
      new Set(item.substituteIds).size === item.substituteIds.length,
      'invalid_input',
      'Повторяющиеся аналоги',
    )
    units += item.quantity
  }
  requireRule(units <= state.rules.maxUnits, 'limit_exceeded', 'Превышено общее количество товаров')
  const limit = request.exception?.limitKopecks ?? verificationRule(state, request).limitKopecks
  requireRule(requestTotal(request) <= limit, 'limit_exceeded', 'Превышен лимит суммы заявки')
}
export function validateSubmission(state: DemoState, request: ManagedRequest, now: string) {
  validateRequest(state, request)
  const store = state.catalog.stores.find((store) => store.id === request.storeId)!
  requireRule(
    requestTotal(request) >= store.minimumOrderKopecks,
    'minimum_order',
    'Сумма всей заявки ниже минимума заказа магазина. Добавьте продукты перед подачей.',
  )
  const peers = state.requests.filter(
    (peer) => peer.ownerId === request.ownerId && peer.id !== request.id,
  )
  requireRule(
    request.exception?.allowAdditionalActive ||
      !peers.some((peer) => peer.status !== 'draft' && !isTerminal(peer)),
    'active_request',
    'Уже есть активная заявка',
  )
  const cooldown = verificationRule(state, request).cooldownDays * 86_400_000
  requireRule(
    request.exception?.waiveCooldown ||
      !peers.some(
        (peer) => peer.publishedAt && timestamp(now) - timestamp(peer.publishedAt) < cooldown,
      ),
    'cooldown',
    'Интервал повторной подачи ещё не истёк',
  )
}
export function liveReservation(expiresAt: string, status: string, now: string) {
  return status === 'active' && timestamp(expiresAt) > timestamp(now)
}
export function reservedQuantity(state: DemoState, requestId: string, itemId: string, now: string) {
  return state.reservations
    .filter((reservation) => liveReservation(reservation.expiresAt, reservation.status, now))
    .flatMap((reservation) => reservation.lines)
    .filter((line) => line.requestId === requestId && line.itemId === itemId)
    .reduce((sum, line) => sum + line.quantity, 0)
}
export function stockBalance(state: DemoState, storeId: string, productId: string, now: string) {
  const stock = state.catalog.stock.find(
    (stock) => stock.storeId === storeId && stock.productId === productId,
  )
  if (!stock) return 0
  const funded = state.allocations.filter(
    (allocation) =>
      allocation.status === 'funded' &&
      (() => {
        const request = requestById(state, allocation.requestId)
        return (
          request.storeId === storeId &&
          request.items.find((item) => item.id === allocation.itemId)?.product.id === productId
        )
      })(),
  ).length
  const held = state.reservations
    .filter((reservation) => liveReservation(reservation.expiresAt, reservation.status, now))
    .flatMap((reservation) => reservation.lines)
    .filter((line) => {
      const request = requestById(state, line.requestId)
      return (
        request.storeId === storeId &&
        request.items.find((item) => item.id === line.itemId)?.product.id === productId
      )
    })
    .reduce((sum, line) => sum + line.quantity, 0)
  return stock.availableQuantity - funded - held
}
export function freeStock(state: DemoState, storeId: string, productId: string, now: string) {
  return Math.max(0, stockBalance(state, storeId, productId, now))
}
