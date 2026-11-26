import type { Action, DraftLine } from './commands'
import { touch, type CommandContext } from './command-context'
import type { ManagedRequest } from './core-model'
import { releaseAllocation, releaseRequestReservations, syncFunding } from './funding'
import { lineTotal, sumMoney } from './money'
import {
  actorUser,
  editAccess,
  identifier,
  liveReservation,
  organizationAccess,
  positiveInteger,
  reasonRequired,
  requestById,
  requireRule,
  timestamp,
  validateRequest,
  validateSubmission,
} from './rules'

function draftItems(ctx: CommandContext, request: ManagedRequest, lines: DraftLine[]) {
  const store = ctx.state.catalog.stores.find((store) => store.id === request.storeId)
  requireRule(store?.assemblyEnabled, 'unavailable', 'Выберите магазин со сборкой заказов')
  request.city = store.city
  request.items = lines.map((line) => {
    const product = ctx.state.catalog.products.find((product) => product.id === line.productId)
    const stock = ctx.state.catalog.stock.find(
      (stock) => stock.storeId === store.id && stock.productId === line.productId,
    )
    requireRule(
      product && stock && stock.availableQuantity >= line.quantity,
      'unavailable',
      'Недостаточно товара в выбранном магазине',
    )
    return {
      id: `${request.id}-${product.id}`,
      product: { ...product, unitPriceKopecks: stock.unitPriceKopecks },
      quantity: line.quantity,
      fundedQuantity: 0,
      priority: line.priority,
      substituteIds: [...line.substituteIds],
    }
  })
  validateRequest(ctx.state, request, true)
}

export function handleRequest(ctx: CommandContext, action: Action): string | undefined {
  const { state, actor, now } = ctx
  if (action.type === 'create_request') {
    identifier(action.requestId)
    requireRule(
      !state.requests.some((request) => request.id === action.requestId),
      'invalid_input',
      'Заявка уже существует',
    )
    const owner = state.users.find((user) => user.id === action.ownerId)
    requireRule(
      owner?.adult && owner.roles.includes('recipient'),
      'invalid_input',
      'Требуется совершеннолетний демо-получатель',
    )
    const creator = actorUser(state, actor)
    requireRule(
      (actor.role === 'recipient' && actor.userId === owner.id) ||
        ((actor.role === 'fund' || actor.role === 'partner') &&
          creator.organizationId === owner.organizationId),
      'forbidden',
      'Нельзя создать заявку за этого пользователя',
    )
    requireRule(owner.organizationId, 'invalid_input', 'Получатель не назначен организации демо')
    requireRule(
      typeof action.allowPartial === 'boolean',
      'invalid_input',
      'Требуется явное согласие на частичную выдачу',
    )
    const request: ManagedRequest = {
      id: action.requestId,
      ownerId: owner.id,
      organizationId: owner.organizationId,
      storeId: action.storeId,
      city: '',
      status: 'draft',
      identityVerified: false,
      needVerified: false,
      deadline: now,
      allowPartial: action.allowPartial,
      revision: 0,
      items: [],
      createdAt: now,
      publishedAt: null,
      exception: null,
    }
    draftItems(ctx, request, action.items)
    state.requests.push(request)
    if (actor.role === 'partner') creator.assignedRequestIds.push(request.id)
    touch(request)
    return request.id
  }
  const types = [
    'assign_partner',
    'edit_request',
    'submit_request',
    'verify_request',
    'grant_exception',
    'approve_request',
    'reject_request',
    'expire_request',
    'extend_deadline',
    'close_request',
    'prepare_fulfillment',
  ]
  if (!types.includes(action.type) || !('requestId' in action)) return undefined
  const request = requestById(state, action.requestId)
  if (action.type === 'edit_request' || action.type === 'submit_request')
    editAccess(state, actor, request)
  else organizationAccess(state, actor, request)
  switch (action.type) {
    case 'assign_partner': {
      requireRule(actor.role === 'fund', 'forbidden', 'Назначение выполняет фонд')
      const partner = state.users.find((user) => user.id === action.partnerId)
      requireRule(
        partner &&
          partner.roles.includes('partner') &&
          partner.organizationId === request.organizationId,
        'forbidden',
        'Партнёр не относится к организации',
      )
      if (!partner.assignedRequestIds.includes(request.id))
        partner.assignedRequestIds.push(request.id)
      break
    }
    case 'edit_request':
      requireRule(
        request.status === 'draft',
        'invalid_transition',
        'Редактировать можно только черновик',
      )
      requireRule(
        typeof action.allowPartial === 'boolean',
        'invalid_input',
        'Некорректное согласие',
      )
      request.storeId = action.storeId
      request.allowPartial = action.allowPartial
      draftItems(ctx, request, action.items)
      break
    case 'submit_request':
      requireRule(
        request.status === 'draft',
        'invalid_transition',
        'На проверку передаётся только черновик',
      )
      validateSubmission(state, request, now)
      request.status = 'review'
      break
    case 'verify_request':
      requireRule(
        request.status === 'review' || request.status === 'draft',
        'invalid_transition',
        'Проверки фиксируются до публикации',
      )
      requireRule(
        typeof action.identityVerified === 'boolean' && typeof action.needVerified === 'boolean',
        'invalid_input',
        'Два признака проверки должны быть boolean',
      )
      request.identityVerified = action.identityVerified
      request.needVerified = action.needVerified
      break
    case 'grant_exception':
      requireRule(
        request.status === 'draft' || request.status === 'review',
        'invalid_transition',
        'Исключение оформляется до публикации',
      )
      reasonRequired(action.reason)
      if (action.limitKopecks !== null) positiveInteger(action.limitKopecks, 'Лимит исключения')
      requireRule(
        typeof action.allowAdditionalActive === 'boolean' &&
          typeof action.waiveCooldown === 'boolean',
        'invalid_input',
        'Некорректное исключение',
      )
      request.exception = {
        reason: action.reason.trim(),
        actorId: actor.userId,
        at: now,
        limitKopecks: action.limitKopecks,
        allowAdditionalActive: action.allowAdditionalActive,
        waiveCooldown: action.waiveCooldown,
      }
      break
    case 'approve_request':
      requireRule(
        request.status === 'review',
        'invalid_transition',
        'Одобрить можно заявку на проверке',
      )
      validateSubmission(state, request, now)
      requireRule(
        timestamp(action.deadline) > timestamp(now),
        'invalid_input',
        'Срок должен быть в будущем',
      )
      request.deadline = action.deadline
      request.publishedAt = now
      request.status = 'published'
      break
    case 'reject_request':
      requireRule(
        request.status === 'review',
        'invalid_transition',
        'Отклонить можно заявку на проверке',
      )
      reasonRequired(action.reason)
      request.status = 'rejected'
      break
    case 'expire_request':
      requireRule(
        ['published', 'funding'].includes(request.status),
        'invalid_transition',
        'Нельзя зафиксировать истечение в этом состоянии',
      )
      requireRule(
        timestamp(request.deadline) <= timestamp(now),
        'invalid_transition',
        'Срок сбора ещё не истёк',
      )
      releaseRequestReservations(ctx, request.id)
      request.status = 'expired'
      break
    case 'extend_deadline':
      requireRule(
        ['published', 'funding', 'expired'].includes(request.status),
        'invalid_transition',
        'Нельзя продлить этот сбор',
      )
      requireRule(
        timestamp(action.deadline) > Math.max(timestamp(now), timestamp(request.deadline)),
        'invalid_input',
        'Новый срок должен продлевать сбор',
      )
      request.deadline = action.deadline
      request.status = request.items.some((item) => item.fundedQuantity > 0)
        ? 'funding'
        : 'published'
      break
    case 'close_request':
      requireRule(
        ['published', 'funding', 'expired', 'fulfillable'].includes(request.status),
        'invalid_transition',
        'Сбор нельзя закрыть в этом состоянии',
      )
      reasonRequired(action.reason)
      releaseRequestReservations(ctx, request.id)
      for (const allocation of state.allocations.filter(
        (allocation) => allocation.requestId === request.id && allocation.status === 'funded',
      ))
        releaseAllocation(ctx, allocation.id)
      request.status = 'closed'
      syncFunding(ctx, request.id)
      break
    case 'prepare_fulfillment': {
      requireRule(
        ['published', 'funding', 'expired'].includes(request.status),
        'invalid_transition',
        'Заявка не готовится к исполнению',
      )
      requireRule(
        !state.reservations.some(
          (reservation) =>
            liveReservation(reservation.expiresAt, reservation.status, now) &&
            reservation.lines.some((line) => line.requestId === request.id),
        ),
        'invalid_transition',
        'Дождитесь завершения тестовых платежей',
      )
      const allocations = state.allocations.filter(
        (allocation) => allocation.requestId === request.id && allocation.status === 'funded',
      )
      requireRule(allocations.length > 0, 'minimum_order', 'Нет оплаченных единиц')
      requireRule(
        request.allowPartial ||
          request.items.every((item) => item.fundedQuantity === item.quantity),
        'partial_forbidden',
        'Получатель не разрешил частичную выдачу',
      )
      const store = state.catalog.stores.find((store) => store.id === request.storeId)!
      requireRule(
        sumMoney(allocations.map((allocation) => lineTotal(allocation.amountKopecks, 1))) >=
          store.minimumOrderKopecks,
        'minimum_order',
        'Не достигнут минимум заказа',
      )
      request.status = 'fulfillable'
      break
    }
    default:
      return undefined
  }
  touch(request)
  return request.id
}
