import type { Action } from './commands'
import { touch, type CommandContext } from './command-context'
import { releaseAllocation, setResidual, syncFunding } from './funding'
import { assertNonNegativeInteger, sumMoney } from './money'
import {
  identifier,
  organizationAccess,
  positiveInteger,
  reasonRequired,
  requestById,
  requireRule,
  storeAccess,
  timestamp,
} from './rules'

export function handleOrder(ctx: CommandContext, action: Action): string | undefined {
  const { state, actor, now } = ctx
  if (action.type === 'update_stock') {
    storeAccess(state, actor, action.storeId)
    positiveInteger(action.unitPriceKopecks, 'Цена')
    assertNonNegativeInteger(action.availableQuantity)
    const stock = state.catalog.stock.find(
      (stock) => stock.storeId === action.storeId && stock.productId === action.productId,
    )
    requireRule(stock, 'not_found', 'Товар магазина не найден')
    stock.unitPriceKopecks = action.unitPriceKopecks
    stock.availableQuantity = action.availableQuantity
    stock.capturedAt = now
    return action.storeId
  }
  if (action.type === 'create_order') {
    identifier(action.orderId)
    requireRule(
      !state.orders.some((order) => order.id === action.orderId),
      'invalid_input',
      'Заказ уже существует',
    )
    const request = requestById(state, action.requestId)
    if (actor.role === 'store') storeAccess(state, actor, request.storeId)
    else organizationAccess(state, actor, request)
    requireRule(
      request.status === 'fulfillable',
      'invalid_transition',
      'Нужна готовность заявки к исполнению',
    )
    requireRule(
      !state.orders.some((order) => order.requestId === request.id),
      'invalid_transition',
      'Для заявки уже создан заказ',
    )
    const store = state.catalog.stores.find((store) => store.id === request.storeId)!
    requireRule(store.assemblyEnabled, 'unavailable', 'Магазин не собирает заказы')
    const allocations = state.allocations
      .filter((allocation) => allocation.requestId === request.id && allocation.status === 'funded')
      .sort((a, b) => {
        const ai = request.items.find((item) => item.id === a.itemId)!
        const bi = request.items.find((item) => item.id === b.itemId)!
        return (
          Number(bi.priority === 'essential') - Number(ai.priority === 'essential') ||
          a.id.localeCompare(b.id, 'en')
        )
      })
    const items = []
    for (const allocation of allocations) {
      const item = request.items.find((item) => item.id === allocation.itemId)!
      const stock = state.catalog.stock.find(
        (stock) => stock.storeId === store.id && stock.productId === item.product.id,
      )!
      if (stock.availableQuantity === 0) {
        requireRule(
          request.allowPartial,
          'partial_forbidden',
          'Товар недоступен, частичная выдача запрещена',
        )
        releaseAllocation(ctx, allocation.id)
        continue
      }
      requireRule(
        stock.unitPriceKopecks <= allocation.amountKopecks,
        'price_increased',
        'Цена выросла: требуется новое согласованное финансирование, автоматического списания нет',
      )
      allocation.status = 'ordered'
      allocation.orderId = action.orderId
      allocation.finalKopecks = stock.unitPriceKopecks
      stock.availableQuantity -= 1
      items.push({
        allocationId: allocation.id,
        itemId: item.id,
        productId: item.product.id,
        unitPriceKopecks: stock.unitPriceKopecks,
      })
      setResidual(ctx, allocation.id, allocation.amountKopecks - stock.unitPriceKopecks, false)
    }
    requireRule(
      items.length > 0 &&
        sumMoney(items.map((item) => item.unitPriceKopecks)) >= store.minimumOrderKopecks,
      'minimum_order',
      'Фактический заказ ниже минимума магазина',
    )
    requireRule(
      request.allowPartial ||
        items.length === request.items.reduce((sum, item) => sum + item.quantity, 0),
      'partial_forbidden',
      'Нельзя выдать неполный состав',
    )
    state.orders.push({
      id: action.orderId,
      requestId: request.id,
      storeId: store.id,
      status: 'created',
      createdAt: now,
      items,
    })
    request.status = 'ordered'
    syncFunding(ctx, request.id)
    return action.orderId
  }
  if (action.type === 'redeem_pickup') {
    const number = action.code.startsWith('demo-pickup:')
      ? action.code.slice('demo-pickup:'.length)
      : action.code
    const token = state.pickupTokens.find((token) => token.number === number)
    requireRule(token, 'not_found', 'Номер выдачи не найден')
    const order = state.orders.find((order) => order.id === token.orderId)!
    storeAccess(state, actor, order.storeId)
    requireRule(!token.redeemedAt, 'already_redeemed', 'Код уже использован в этом состоянии демо')
    requireRule(order.status === 'ready', 'invalid_transition', 'Заказ не готов к выдаче')
    requireRule(
      timestamp(token.expiresAt) > timestamp(now),
      'token_expired',
      'Срок действия номера выдачи истёк',
    )
    token.redeemedAt = now
    order.status = 'issued'
    for (const item of order.items) {
      const allocation = state.allocations.find(
        (allocation) => allocation.id === item.allocationId,
      )!
      allocation.status = 'issued'
      setResidual(ctx, allocation.id, allocation.amountKopecks - item.unitPriceKopecks, true)
    }
    const request = requestById(state, order.requestId)
    request.status =
      order.items.length === request.items.reduce((sum, item) => sum + item.quantity, 0)
        ? 'fulfilled'
        : 'partially_fulfilled'
    touch(request)
    state.evidence.push({
      id: `evidence-${order.id}`,
      orderId: order.id,
      actorId: actor.userId,
      issuedAt: now,
    })
    return order.id
  }
  if (
    !['start_assembly', 'ready_order', 'cancel_order'].includes(action.type) ||
    !('orderId' in action)
  )
    return undefined
  const order = state.orders.find((order) => order.id === action.orderId)
  requireRule(order, 'not_found', 'Заказ не найден')
  const request = requestById(state, order.requestId)
  if (actor.role === 'store') storeAccess(state, actor, order.storeId)
  else {
    requireRule(action.type === 'cancel_order', 'forbidden', 'Сборку подтверждает только магазин')
    organizationAccess(state, actor, request)
  }
  switch (action.type) {
    case 'start_assembly':
      requireRule(
        order.status === 'created',
        'invalid_transition',
        'Сборку можно начать только для созданного заказа',
      )
      order.status = 'assembling'
      break
    case 'ready_order':
      requireRule(order.status === 'assembling', 'invalid_transition', 'Сначала начните сборку')
      order.status = 'ready'
      state.pickupTokens.push({
        orderId: order.id,
        number: `DEMO-${order.id}`,
        expiresAt: new Date(timestamp(now) + state.rules.pickupHours * 3_600_000).toISOString(),
        redeemedAt: null,
      })
      break
    case 'cancel_order': {
      reasonRequired(action.reason)
      const token = state.pickupTokens.find((token) => token.orderId === order.id)
      const expiredReady =
        order.status === 'ready' &&
        token &&
        timestamp(token.expiresAt) <= timestamp(now) &&
        (actor.role === 'fund' || actor.role === 'partner')
      requireRule(
        order.status === 'created' || order.status === 'assembling' || expiredReady,
        'invalid_transition',
        'Отмена в этом состоянии запрещена',
      )
      for (const item of order.items) {
        const stock = state.catalog.stock.find(
          (stock) => stock.storeId === order.storeId && stock.productId === item.productId,
        )!
        stock.availableQuantity += 1
        assertNonNegativeInteger(stock.availableQuantity)
        releaseAllocation(ctx, item.allocationId)
      }
      order.status = 'cancelled'
      request.status = 'closed'
      syncFunding(ctx, request.id)
      break
    }
    default:
      return undefined
  }
  return order.id
}
