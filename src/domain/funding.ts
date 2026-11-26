import type { Action } from './commands'
import type { CommandContext } from './command-context'
import { touch } from './command-context'
import { lineTotal, sumMoney } from './money'
import {
  actorUser,
  freeStock,
  identifier,
  liveReservation,
  positiveInteger,
  requestById,
  requireRule,
  reservedQuantity,
  stockBalance,
  timestamp,
} from './rules'

export function syncFunding(ctx: CommandContext, requestId: string) {
  const request = requestById(ctx.state, requestId)
  for (const item of request.items) {
    item.fundedQuantity = ctx.state.allocations.filter(
      (allocation) =>
        allocation.requestId === requestId &&
        allocation.itemId === item.id &&
        allocation.status !== 'released',
    ).length
  }
  if (['published', 'funding'].includes(request.status)) {
    request.status = request.items.every((item) => item.fundedQuantity === item.quantity)
      ? 'fulfillable'
      : request.items.some((item) => item.fundedQuantity > 0)
        ? 'funding'
        : 'published'
  }
  touch(request)
}

export function expireReservations(ctx: CommandContext) {
  for (const reservation of ctx.state.reservations) {
    if (
      reservation.status === 'active' &&
      !liveReservation(reservation.expiresAt, reservation.status, ctx.now)
    ) {
      reservation.status = 'expired'
      const payment = ctx.state.payments.find(
        (payment) => payment.contributionId === reservation.contributionId,
      )!
      payment.status = 'failed'
      ctx.emit('reservation_expired', reservation.contributionId)
    }
  }
}
export function releaseRequestReservations(ctx: CommandContext, requestId: string) {
  for (const reservation of ctx.state.reservations) {
    if (
      reservation.status === 'active' &&
      reservation.lines.some((line) => line.requestId === requestId)
    ) {
      reservation.status = 'released'
      ctx.state.payments.find(
        (payment) => payment.contributionId === reservation.contributionId,
      )!.status = 'failed'
      ctx.emit('payment_voided', reservation.contributionId)
    }
  }
}
export function setResidual(
  ctx: CommandContext,
  allocationId: string,
  amountKopecks: number,
  processed: boolean,
) {
  const allocation = ctx.state.allocations.find((allocation) => allocation.id === allocationId)!
  const contribution = ctx.state.contributions.find(
    (contribution) => contribution.id === allocation.contributionId,
  )!
  const existing = ctx.state.residuals.find((residual) => residual.allocationId === allocationId)
  if (existing) {
    existing.amountKopecks = amountKopecks
    existing.status = processed ? 'processed' : 'pending'
  } else if (amountKopecks > 0) {
    ctx.state.residuals.push({
      id: `residual-${allocationId}`,
      allocationId,
      amountKopecks,
      policy: contribution.residualPolicy,
      status: processed ? 'processed' : 'pending',
    })
  }
}
export function releaseAllocation(ctx: CommandContext, allocationId: string) {
  const allocation = ctx.state.allocations.find((allocation) => allocation.id === allocationId)!
  allocation.status = 'released'
  allocation.finalKopecks = 0
  setResidual(ctx, allocation.id, allocation.amountKopecks, true)
}

export function handleFunding(ctx: CommandContext, action: Action): string | undefined {
  const { state, actor, now } = ctx
  switch (action.type) {
    case 'initiate_payment': {
      const donor = actorUser(state, actor)
      requireRule(
        actor.role === 'donor' && donor.adult,
        'forbidden',
        'Требуется совершеннолетний демо-благотворитель',
      )
      identifier(action.contributionId)
      requireRule(
        !state.contributions.some((value) => value.id === action.contributionId),
        'invalid_input',
        'Вклад уже существует',
      )
      requireRule(
        ['next_help', 'fund_program', 'refund'].includes(action.residualPolicy),
        'invalid_input',
        'Выберите политику остатка до подтверждения',
      )
      requireRule(
        action.lines.length > 0 && action.lines.length <= state.rules.maxLines * 10,
        'invalid_input',
        'Нужен непустой допустимый выбор',
      )
      const keys = action.lines.map((line) => `${line.requestId}/${line.itemId}`)
      requireRule(new Set(keys).size === keys.length, 'invalid_input', 'Дублирование строки выбора')
      const reservation = {
        id: action.contributionId,
        contributionId: action.contributionId,
        lines: [] as {
          requestId: string
          itemId: string
          quantity: number
          unitPriceKopecks: number
        }[],
        expiresAt: new Date(timestamp(now) + state.rules.reservationMinutes * 60_000).toISOString(),
        status: 'active' as const,
      }
      // Add to the working clone first, so same-SKU selections also see earlier held units.
      state.reservations.push(reservation)
      for (const line of action.lines) {
        positiveInteger(line.quantity, 'Количество')
        const request = requestById(state, line.requestId)
        requireRule(
          ['published', 'funding'].includes(request.status),
          'invalid_transition',
          'Заявка не принимает финансирование',
        )
        requireRule(
          timestamp(request.deadline) > timestamp(now),
          'deadline_expired',
          'Срок сбора истёк',
        )
        const item = request.items.find((item) => item.id === line.itemId)
        requireRule(item, 'not_found', 'Позиция не найдена')
        const store = state.catalog.stores.find((store) => store.id === request.storeId)!
        requireRule(store.assemblyEnabled, 'unavailable', 'Магазин не собирает заказы')
        const stock = state.catalog.stock.find(
          (stock) => stock.storeId === store.id && stock.productId === item.product.id,
        )!
        requireRule(
          stock.unitPriceKopecks <= item.product.unitPriceKopecks,
          'price_increased',
          'Цена выросла: сначала согласуйте новую цену заявки',
        )
        requireRule(
          line.quantity <=
            item.quantity -
              item.fundedQuantity -
              reservedQuantity(state, request.id, item.id, now) &&
            line.quantity <= freeStock(state, request.storeId, item.product.id, now),
          'unavailable',
          'Выбор превышает доступные единицы; обновите сумму',
        )
        reservation.lines.push({ ...line, unitPriceKopecks: item.product.unitPriceKopecks })
      }
      const amountKopecks = sumMoney(
        reservation.lines.map((line) => lineTotal(line.unitPriceKopecks, line.quantity)),
      )
      state.contributions.push({
        id: action.contributionId,
        donorId: actor.userId,
        residualPolicy: action.residualPolicy,
        amountKopecks,
        createdAt: now,
      })
      state.payments.push({
        id: action.contributionId,
        contributionId: action.contributionId,
        amountKopecks,
        status: 'initiated',
        confirmedAt: null,
      })
      return action.contributionId
    }
    case 'confirm_payment':
    case 'fail_payment': {
      const contribution = state.contributions.find((value) => value.id === action.contributionId)
      requireRule(contribution, 'not_found', 'Вклад не найден')
      requireRule(
        actor.role === 'donor' && contribution.donorId === actor.userId,
        'forbidden',
        'Это чужой тестовый платёж',
      )
      const reservation = state.reservations.find(
        (value) => value.contributionId === contribution.id,
      )!
      requireRule(
        reservation.status !== 'expired',
        'reservation_expired',
        'Резерв истёк; выберите товары заново',
      )
      const payment = state.payments.find((value) => value.contributionId === contribution.id)!
      requireRule(
        payment.status === 'initiated' && reservation.status === 'active',
        'invalid_transition',
        'Платёж уже обработан',
      )
      if (action.type === 'fail_payment') {
        payment.status = 'failed'
        reservation.status = 'released'
        return contribution.id
      }
      positiveInteger(action.amountKopecks, 'Сумма платежа')
      requireRule(
        action.amountKopecks === contribution.amountKopecks,
        'amount_mismatch',
        'Подтвердите точную сумму выбранных товаров',
      )
      for (const line of reservation.lines) {
        const request = requestById(state, line.requestId)
        requireRule(
          ['published', 'funding'].includes(request.status),
          'invalid_transition',
          'Заявка больше не принимает финансирование',
        )
        requireRule(
          timestamp(request.deadline) > timestamp(now),
          'deadline_expired',
          'Срок сбора истёк',
        )
        const item = request.items.find((item) => item.id === line.itemId)!
        const stock = state.catalog.stock.find(
          (stock) => stock.storeId === request.storeId && stock.productId === item.product.id,
        )!
        requireRule(
          stock.unitPriceKopecks <= line.unitPriceKopecks,
          'price_increased',
          'Цена изменилась до подтверждения; обновите выбор',
        )
        requireRule(
          stockBalance(state, request.storeId, item.product.id, now) >= 0,
          'unavailable',
          'Доступный запас изменился до подтверждения',
        )
        requireRule(
          item.fundedQuantity + line.quantity <= item.quantity,
          'unavailable',
          'Позиция уже профинансирована',
        )
      }
      for (const line of reservation.lines) {
        const request = requestById(state, line.requestId)
        const item = request.items.find((item) => item.id === line.itemId)!
        for (let index = 0; index < line.quantity; index++) {
          state.allocations.push({
            id: `${contribution.id}-${state.allocations.filter((value) => value.contributionId === contribution.id).length + 1}`,
            contributionId: contribution.id,
            requestId: request.id,
            itemId: item.id,
            amountKopecks: line.unitPriceKopecks,
            status: 'funded',
            orderId: null,
            finalKopecks: null,
          })
        }
      }
      payment.status = 'confirmed'
      payment.confirmedAt = now
      reservation.status = 'consumed'
      for (const requestId of new Set(reservation.lines.map((line) => line.requestId)))
        syncFunding(ctx, requestId)
      return contribution.id
    }
    case 'expire_reservations':
      requireRule(actor.role === 'fund', 'forbidden', 'Очистку резервов запускает демо-фонд')
      return 'demo'
    default:
      return undefined
  }
}
