import type { Actor, DemoState, Result } from './core-model'
import { sumMoney } from './money'
import {
  actorUser,
  liveReservation,
  organizationAccess,
  requestById,
  RuleViolation,
  storeAccess,
  editAccess,
  verificationRule,
  freeStock,
  reservedQuantity,
} from './rules'
import { toPublicBasket } from './public-basket'

function authorized<T>(query: () => T): Result<T> {
  try {
    return { ok: true, value: query() }
  } catch (error) {
    if (error instanceof RuleViolation)
      return { ok: false, error: { code: error.code, message: error.message } }
    throw error
  }
}
export function publicBaskets(state: DemoState, now: string) {
  return state.requests
    .filter(
      (request) =>
        ['published', 'funding'].includes(request.status) &&
        Date.parse(request.deadline) > Date.parse(now),
    )
    .map((request) => {
      const basket = toPublicBasket(request)
      const store = state.catalog.stores.find((store) => store.id === request.storeId)!
      for (const item of basket.items) {
        const productId = request.items.find((row) => row.id === item.id)!.product.id
        const stock = state.catalog.stock.find(
          (stock) => stock.storeId === store.id && stock.productId === productId,
        )!
        item.availableQuantity =
          !store.assemblyEnabled || stock.unitPriceKopecks > item.unitPriceKopecks
            ? 0
            : Math.max(
                0,
                Math.min(
                  item.quantity -
                    item.fundedQuantity -
                    reservedQuantity(state, request.id, item.id, now),
                  freeStock(state, store.id, productId, now),
                ),
              )
      }
      return basket
    })
}
export function recipientRequests(state: DemoState, actor: Actor) {
  return authorized(() => {
    actorUser(state, actor)
    if (actor.role !== 'recipient')
      throw new RuleViolation('forbidden', 'Требуется перспектива получателя')
    return state.requests
      .filter((request) => request.ownerId === actor.userId)
      .map((request) => ({
        ...toPublicBasket(request),
        status: request.status,
        allowPartial: request.allowPartial,
        storeId: request.storeId,
        orderId: state.orders.find((order) => order.requestId === request.id)?.id ?? null,
      }))
  })
}
export function requestDetail(state: DemoState, actor: Actor, requestId: string) {
  return authorized(() => {
    actorUser(state, actor)
    const request = requestById(state, requestId)
    editAccess(state, actor, request)
    return {
      request: structuredClone(request),
      orderId: state.orders.find((order) => order.requestId === request.id)?.id ?? null,
      limitKopecks:
        request.exception?.limitKopecks ?? verificationRule(state, request).limitKopecks,
      maxQuantity: state.rules.maxQuantityPerLine,
      maxUnits: state.rules.maxUnits,
      cooldownDays: verificationRule(state, request).cooldownDays,
    }
  })
}
export function readyRequests(state: DemoState, actor: Actor, storeId: string) {
  return authorized(() => {
    storeAccess(state, actor, storeId)
    return state.requests
      .filter((request) => request.storeId === storeId && request.status === 'fulfillable')
      .map(toPublicBasket)
  })
}
export function recipientPickup(state: DemoState, actor: Actor, orderId: string) {
  return authorized(() => {
    actorUser(state, actor)
    const order = state.orders.find((order) => order.id === orderId)
    if (!order) throw new RuleViolation('not_found', 'Заказ не найден')
    const request = requestById(state, order.requestId)
    if (actor.role !== 'recipient' || request.ownerId !== actor.userId)
      throw new RuleViolation('forbidden', 'Это чужой заказ')
    const token = state.pickupTokens.find((token) => token.orderId === orderId)
    const store = state.catalog.stores.find((store) => store.id === order.storeId)!
    return {
      orderId,
      status: order.status,
      city: store.city,
      address: store.address,
      pickup: token
        ? {
            number: token.number,
            qrPayload: `demo-pickup:${token.number}`,
            expiresAt: token.expiresAt,
            redeemedAt: token.redeemedAt,
          }
        : null,
    }
  })
}
export function moderationRequests(state: DemoState, actor: Actor) {
  return authorized(() => {
    const user = actorUser(state, actor)
    if (actor.role !== 'fund' && actor.role !== 'partner')
      throw new RuleViolation('forbidden', 'Требуется перспектива организации')
    return state.requests
      .filter(
        (request) =>
          request.organizationId === user.organizationId &&
          (actor.role === 'fund' || user.assignedRequestIds.includes(request.id)),
      )
      .map((request) => structuredClone(request))
  })
}
export function retailerOrders(state: DemoState, actor: Actor, storeId: string) {
  return authorized(() => {
    storeAccess(state, actor, storeId)
    return state.orders
      .filter((order) => order.storeId === storeId)
      .map((order) => ({
        id: order.id,
        requestId: order.requestId,
        status: order.status,
        items: order.items.map((item) => ({
          productId: item.productId,
          name: state.catalog.products.find((product) => product.id === item.productId)!.name,
          pack: state.catalog.products.find((product) => product.id === item.productId)!.pack,
          unitPriceKopecks: item.unitPriceKopecks,
        })),
        token: state.pickupTokens.find((token) => token.orderId === order.id)?.number ?? null,
      }))
  })
}
export function contributionView(state: DemoState, actor: Actor, contributionId: string) {
  return authorized(() => {
    actorUser(state, actor)
    const contribution = state.contributions.find(
      (contribution) => contribution.id === contributionId,
    )
    if (!contribution) throw new RuleViolation('not_found', 'Вклад не найден')
    if (actor.role !== 'donor' || contribution.donorId !== actor.userId)
      throw new RuleViolation('forbidden', 'Это чужой вклад')
    const allocations = state.allocations.filter(
      (allocation) => allocation.contributionId === contributionId,
    )
    return {
      id: contribution.id,
      createdAt: contribution.createdAt,
      expiresAt: state.reservations.find(
        (reservation) => reservation.contributionId === contributionId,
      )!.expiresAt,
      selection: state.reservations
        .find((reservation) => reservation.contributionId === contributionId)!
        .lines.map((line) => {
          const request = requestById(state, line.requestId)
          const item = request.items.find((item) => item.id === line.itemId)!
          return {
            basketId: request.id,
            city: request.city,
            name: item.product.name,
            pack: item.product.pack,
            quantity: line.quantity,
            unitPriceKopecks: line.unitPriceKopecks,
          }
        }),
      orders: state.orders
        .filter((order) =>
          order.items.some((item) =>
            allocations.some((allocation) => allocation.id === item.allocationId),
          ),
        )
        .map((order) => ({
          status: order.status,
          basketId: order.requestId,
          issuedAt: state.evidence.find((entry) => entry.orderId === order.id)?.issuedAt ?? null,
        })),
      residualPolicy: contribution.residualPolicy,
      amountKopecks: contribution.amountKopecks,
      paymentStatus: state.payments.find((payment) => payment.contributionId === contributionId)!
        .status,
      items: allocations.map((allocation) => {
        const request = requestById(state, allocation.requestId)
        const item = request.items.find((item) => item.id === allocation.itemId)!
        return {
          basketId: request.id,
          city: request.city,
          name: item.product.name,
          pack: item.product.pack,
          status: allocation.status,
          fundedKopecks: allocation.amountKopecks,
          issuedKopecks: allocation.status === 'issued' ? allocation.finalKopecks! : 0,
        }
      }),
      residuals: state.residuals
        .filter((entry) => allocations.some((allocation) => allocation.id === entry.allocationId))
        .map((entry) => ({
          amountKopecks: entry.amountKopecks,
          policy: entry.policy,
          status: entry.status,
        })),
    }
  })
}
export function contributionsFor(state: DemoState, actor: Actor) {
  return authorized(() => {
    actorUser(state, actor)
    if (actor.role !== 'donor')
      throw new RuleViolation('forbidden', 'Требуется перспектива благотворителя')
    return state.contributions
      .filter((contribution) => contribution.donorId === actor.userId)
      .map((contribution) => {
        const view = contributionView(state, actor, contribution.id)
        if (!view.ok) throw new RuleViolation(view.error.code, view.error.message)
        return view.value
      })
  })
}
export function reportingTotals(state: DemoState, actor: Actor, now: string) {
  return authorized(() => {
    const user = actorUser(state, actor)
    if (actor.role !== 'fund' && actor.role !== 'partner')
      throw new RuleViolation('forbidden', 'Отчёт доступен организации')
    const inScope = (requestId: string) =>
      requestById(state, requestId).organizationId === user.organizationId &&
      (actor.role === 'fund' || user.assignedRequestIds.includes(requestId))
    const allocations = state.allocations.filter((allocation) => inScope(allocation.requestId))
    const requestIds = new Set(
      state.requests.filter((request) => inScope(request.id)).map((request) => request.id),
    )
    const orders = state.orders.filter((order) => requestIds.has(order.requestId))
    const assembled = orders.filter((order) => ['ready', 'issued'].includes(order.status))
    const residuals = state.residuals.filter((entry) =>
      allocations.some((allocation) => allocation.id === entry.allocationId),
    )
    const promisedKopecks = sumMoney(
      state.reservations
        .filter((reservation) => liveReservation(reservation.expiresAt, reservation.status, now))
        .flatMap((reservation) => reservation.lines)
        .filter((line) => requestIds.has(line.requestId))
        .map((line) => line.quantity * line.unitPriceKopecks),
    )
    return {
      orders: orders.map((order) => ({
        id: order.id,
        requestId: order.requestId,
        status: order.status,
        amountKopecks: sumMoney(order.items.map((item) => item.unitPriceKopecks)),
        issuedAt: state.evidence.find((entry) => entry.orderId === order.id)?.issuedAt ?? null,
      })),
      assembledOrderCount: assembled.length,
      assembledKopecks: sumMoney(
        assembled.flatMap((order) => order.items.map((item) => item.unitPriceKopecks)),
      ),
      issuedOrderCount: orders.filter((order) => order.status === 'issued').length,
      pendingResidualKopecks: sumMoney(
        residuals.filter((entry) => entry.status === 'pending').map((entry) => entry.amountKopecks),
      ),
      residualPolicies: (['next_help', 'fund_program', 'refund'] as const).map((policy) => ({
        policy,
        pendingKopecks: sumMoney(
          residuals
            .filter((entry) => entry.policy === policy && entry.status === 'pending')
            .map((entry) => entry.amountKopecks),
        ),
        processedKopecks: sumMoney(
          residuals
            .filter((entry) => entry.policy === policy && entry.status === 'processed')
            .map((entry) => entry.amountKopecks),
        ),
      })),
      requests: state.requests
        .filter((request) => inScope(request.id))
        .map((request) => ({ id: request.id, city: request.city, status: request.status })),
      residuals: state.residuals
        .filter((entry) => allocations.some((allocation) => allocation.id === entry.allocationId))
        .map((entry) => ({
          id: entry.id,
          amountKopecks: entry.amountKopecks,
          policy: entry.policy,
          status: entry.status,
        })),
      promisedKopecks,
      confirmedKopecks: sumMoney(allocations.map((allocation) => allocation.amountKopecks)),
      issuedKopecks: sumMoney(
        allocations
          .filter((allocation) => allocation.status === 'issued')
          .map((allocation) => allocation.finalKopecks!),
      ),
      residualKopecks: sumMoney(
        state.residuals
          .filter(
            (entry) =>
              entry.status === 'processed' &&
              allocations.some((allocation) => allocation.id === entry.allocationId),
          )
          .map((entry) => entry.amountKopecks),
      ),
    }
  })
}
export function auditLog(state: DemoState, actor: Actor, requestId: string) {
  return authorized(() => {
    const request = requestById(state, requestId)
    organizationAccess(state, actor, request)
    // Global payment events may include other requests; never expose full command fingerprints.
    const orderIds = state.orders
      .filter((order) => order.requestId === request.id)
      .map((order) => order.id)
    return state.events
      .filter((event) => event.aggregateId === request.id || orderIds.includes(event.aggregateId))
      .map((event) => structuredClone(event))
  })
}
