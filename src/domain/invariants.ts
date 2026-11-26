import type { CatalogData, DemoState } from './core-model'
import { lineTotal, sumMoney } from './money'
import {
  identifier,
  liveReservation,
  positiveInteger,
  reasonRequired,
  requestById,
  requireRule,
  reservedQuantity,
  timestamp,
  validateRequest,
} from './rules'
import { decodeCatalog, decodeState } from './schema'

function unique(values: string[], label: string) {
  requireRule(
    new Set(values).size === values.length,
    'invalid_input',
    `Повторяющиеся ключи: ${label}`,
  )
}
export function validateCatalog(value: unknown): CatalogData {
  const catalog = decodeCatalog(value)
  requireRule(
    catalog.products.length > 0 && catalog.stores.length > 0,
    'invalid_input',
    'Пустой каталог',
  )
  unique(
    catalog.products.map((product) => product.id),
    'товары',
  )
  unique(
    catalog.products.map((product) => product.sku),
    'SKU',
  )
  unique(
    catalog.stores.map((store) => store.id),
    'магазины',
  )
  unique(
    catalog.stock.map((stock) => `${stock.storeId}/${stock.productId}`),
    'остатки',
  )
  for (const product of catalog.products) {
    identifier(product.id)
    positiveInteger(product.unitPriceKopecks, 'Цена')
    requireRule(
      product.name.trim() && product.pack.trim() && product.sku.trim(),
      'invalid_input',
      'Пустое описание товара',
    )
  }
  for (const store of catalog.stores) {
    identifier(store.id)
    requireRule(store.city.trim() && store.address.trim(), 'invalid_input', 'Пустой магазин')
    positiveInteger(store.minimumOrderKopecks, 'Минимум заказа')
  }
  for (const stock of catalog.stock) {
    requireRule(
      catalog.products.some((product) => product.id === stock.productId) &&
        catalog.stores.some((store) => store.id === stock.storeId),
      'invalid_input',
      'Неизвестный товар/магазин в остатках',
    )
    positiveInteger(stock.unitPriceKopecks, 'Цена магазина')
  }
  return catalog
}

export function assertState(value: unknown): DemoState {
  const state = decodeState(value)
  validateCatalog(state.catalog)
  for (const [name, values] of Object.entries({
    users: state.users,
    requests: state.requests,
    contributions: state.contributions,
    payments: state.payments,
    reservations: state.reservations,
    allocations: state.allocations,
    orders: state.orders,
    evidence: state.evidence,
    residuals: state.residuals,
    events: state.events,
  }))
    unique(
      values.map((value) => value.id),
      name,
    )
  unique(
    state.pickupTokens.map((token) => token.orderId),
    'код заказа',
  )
  unique(
    state.pickupTokens.map((token) => token.number),
    'номер выдачи',
  )
  unique(
    state.evidence.map((entry) => entry.orderId),
    'факт выдачи',
  )
  unique(
    state.residuals.map((entry) => entry.allocationId),
    'остаток единицы',
  )
  for (const [key, rule] of Object.entries(state.rules)) {
    if (typeof rule === 'number') positiveInteger(rule, key)
    else positiveInteger(rule.limitKopecks, 'Лимит')
  }
  for (const user of state.users) {
    identifier(user.id)
    requireRule(
      user.roles.length > 0 && new Set(user.roles).size === user.roles.length,
      'invalid_input',
      'Некорректные роли пользователя',
    )
    requireRule(
      user.storeId === null || state.catalog.stores.some((store) => store.id === user.storeId),
      'invalid_input',
      'Неизвестный магазин пользователя',
    )
    requireRule(
      user.assignedRequestIds.every((id) =>
        state.requests.some(
          (request) => request.id === id && request.organizationId === user.organizationId,
        ),
      ),
      'invalid_input',
      'Неизвестная назначенная заявка',
    )
  }
  for (const request of state.requests) {
    identifier(request.id)
    requireRule(
      state.users.some(
        (user) => user.id === request.ownerId && user.adult && user.roles.includes('recipient'),
      ),
      'invalid_input',
      'Неизвестный получатель',
    )
    const store = state.catalog.stores.find((store) => store.id === request.storeId)
    requireRule(
      store && store.city === request.city,
      'invalid_input',
      'Некорректный магазин заявки',
    )
    validateRequest(state, request, request.status === 'draft')
    requireRule(
      timestamp(request.createdAt) <= timestamp(state.updatedAt) &&
        (!request.publishedAt || timestamp(request.publishedAt) <= timestamp(state.updatedAt)),
      'invalid_input',
      'Заявка создана в будущем',
    )
    if (request.exception) {
      reasonRequired(request.exception.reason)
      requireRule(
        state.users.some(
          (user) =>
            user.id === request.exception!.actorId &&
            user.organizationId === request.organizationId &&
            (user.roles.includes('fund') || user.roles.includes('partner')),
        ),
        'invalid_input',
        'Исключение не связано с организацией',
      )
      if (request.exception.limitKopecks !== null)
        positiveInteger(request.exception.limitKopecks, 'Лимит исключения')
    }
    unique(
      request.items.map((item) => item.id),
      'строки заявки',
    )
    for (const item of request.items) {
      const product = state.catalog.products.find((product) => product.id === item.product.id)
      requireRule(
        product &&
          product.sku === item.product.sku &&
          product.name === item.product.name &&
          product.pack === item.product.pack &&
          product.category === item.product.category &&
          state.catalog.stock.some(
            (stock) => stock.storeId === store.id && stock.productId === product.id,
          ),
        'invalid_input',
        'Некорректный SKU заявки',
      )
      const funded = state.allocations.filter(
        (allocation) =>
          allocation.requestId === request.id &&
          allocation.itemId === item.id &&
          allocation.status !== 'released',
      ).length
      requireRule(
        item.fundedQuantity === funded && funded <= item.quantity,
        'invalid_input',
        'Нарушен предел финансирования строки',
      )
      requireRule(
        item.fundedQuantity + reservedQuantity(state, request.id, item.id, state.updatedAt) <=
          item.quantity,
        'invalid_input',
        'Резервы превышают свободные единицы строки',
      )
    }
    const full =
      request.items.length > 0 &&
      request.items.every((item) => item.fundedQuantity === item.quantity)
    const hasFunded = request.items.some((item) => item.fundedQuantity > 0)
    if (request.status === 'published')
      requireRule(
        !hasFunded,
        'invalid_input',
        'Оплаченная заявка не может оставаться опубликованной',
      )
    if (request.status === 'funding')
      requireRule(hasFunded && !full, 'invalid_input', 'Некорректный статус сбора')
    if (request.status === 'fulfillable')
      requireRule(
        full || (request.allowPartial && hasFunded),
        'invalid_input',
        'Нет условий готовности к исполнению',
      )
    if (['draft', 'review', 'closed', 'rejected'].includes(request.status))
      requireRule(!hasFunded, 'invalid_input', 'Финансирование недопустимо в этом состоянии')
    if (['ordered', 'fulfilled', 'partially_fulfilled'].includes(request.status))
      requireRule(
        state.orders.some((order) => order.requestId === request.id),
        'invalid_input',
        'Нет заказа заявки',
      )
  }
  for (const contribution of state.contributions) {
    requireRule(
      timestamp(contribution.createdAt) <= timestamp(state.updatedAt),
      'invalid_input',
      'Вклад создан в будущем',
    )
    requireRule(
      state.users.some((user) => user.id === contribution.donorId && user.roles.includes('donor')),
      'invalid_input',
      'Неизвестный благотворитель',
    )
    positiveInteger(contribution.amountKopecks, 'Вклад')
    const payments = state.payments.filter((payment) => payment.contributionId === contribution.id)
    const reservations = state.reservations.filter(
      (reservation) => reservation.contributionId === contribution.id,
    )
    requireRule(
      payments.length === 1 && reservations.length === 1,
      'invalid_input',
      'Вклад требует ровно один платёж и резерв',
    )
    const payment = payments[0]!
    const reservation = reservations[0]!
    requireRule(
      timestamp(reservation.expiresAt) > timestamp(contribution.createdAt) &&
        (payment.confirmedAt === null ||
          (timestamp(payment.confirmedAt) >= timestamp(contribution.createdAt) &&
            timestamp(payment.confirmedAt) <= timestamp(state.updatedAt))),
      'invalid_input',
      'Некорректное время платежа или резерва',
    )
    requireRule(
      payment.amountKopecks === contribution.amountKopecks && reservation.lines.length > 0,
      'invalid_input',
      'Сумма платежа не соответствует вкладу',
    )
    unique(
      reservation.lines.map((line) => `${line.requestId}/${line.itemId}`),
      'резерв',
    )
    requireRule(
      sumMoney(reservation.lines.map((line) => lineTotal(line.unitPriceKopecks, line.quantity))) ===
        contribution.amountKopecks,
      'invalid_input',
      'Неверная сумма резерва',
    )
    for (const line of reservation.lines) {
      const request = requestById(state, line.requestId)
      const item = request.items.find((item) => item.id === line.itemId)
      positiveInteger(line.quantity, 'Резерв')
      requireRule(
        item &&
          line.quantity <= item.quantity &&
          line.unitPriceKopecks === item.product.unitPriceKopecks,
        'invalid_input',
        'Некорректная строка резерва',
      )
      if (liveReservation(reservation.expiresAt, reservation.status, state.updatedAt))
        requireRule(
          ['published', 'funding'].includes(request.status),
          'invalid_input',
          'Резерв на неактивный сбор',
        )
    }
    const allocations = state.allocations.filter(
      (allocation) => allocation.contributionId === contribution.id,
    )
    requireRule(
      payment.status === 'confirmed'
        ? reservation.status === 'consumed' &&
            payment.confirmedAt !== null &&
            sumMoney(allocations.map((allocation) => allocation.amountKopecks)) ===
              payment.amountKopecks
        : allocations.length === 0 &&
            payment.confirmedAt === null &&
            (payment.status === 'initiated'
              ? reservation.status === 'active'
              : ['released', 'expired'].includes(reservation.status)),
      'invalid_input',
      'Нарушен регистр платежа',
    )
    if (payment.status === 'confirmed')
      for (const line of reservation.lines)
        requireRule(
          allocations.filter(
            (allocation) =>
              allocation.requestId === line.requestId && allocation.itemId === line.itemId,
          ).length === line.quantity,
          'invalid_input',
          'Распределения расходятся с резервом',
        )
  }
  requireRule(
    state.payments.length === state.contributions.length &&
      state.reservations.length === state.contributions.length,
    'invalid_input',
    'Неизвестные платежи/резервы',
  )
  for (const allocation of state.allocations) {
    const contribution = state.contributions.find(
      (contribution) => contribution.id === allocation.contributionId,
    )
    const request = requestById(state, allocation.requestId)
    const item = request.items.find((item) => item.id === allocation.itemId)
    requireRule(
      contribution && item && allocation.amountKopecks === item.product.unitPriceKopecks,
      'invalid_input',
      'Неверная единица распределения',
    )
    const residual = state.residuals.find((entry) => entry.allocationId === allocation.id)
    const final = allocation.finalKopecks
    requireRule(
      final === null || final <= allocation.amountKopecks,
      'invalid_input',
      'Отрицательный остаток',
    )
    const expectedResidual =
      allocation.status === 'released'
        ? allocation.amountKopecks
        : final === null
          ? 0
          : allocation.amountKopecks - final
    requireRule(
      (residual?.amountKopecks ?? 0) === expectedResidual &&
        (!residual || residual.policy === contribution.residualPolicy),
      'invalid_input',
      'Нарушена сверка остатка',
    )
    requireRule(
      !residual || residual.status === (allocation.status === 'ordered' ? 'pending' : 'processed'),
      'invalid_input',
      'Неверное состояние остатка',
    )
    if (allocation.status === 'funded')
      requireRule(
        final === null && allocation.orderId === null,
        'invalid_input',
        'Финансирование не равно заказу',
      )
    if (allocation.status === 'released')
      requireRule(final === 0, 'invalid_input', 'Освобождённая единица имеет стоимость')
    if (allocation.status === 'ordered' || allocation.status === 'issued')
      requireRule(
        allocation.orderId &&
          final !== null &&
          final > 0 &&
          state.orders.some(
            (order) =>
              order.id === allocation.orderId &&
              order.items.some((item) => item.allocationId === allocation.id),
          ),
        'invalid_input',
        'Единица не связана с заказом',
      )
  }
  for (const order of state.orders) {
    const request = requestById(state, order.requestId)
    requireRule(
      timestamp(order.createdAt) >= timestamp(request.createdAt) &&
        timestamp(order.createdAt) <= timestamp(state.updatedAt),
      'invalid_input',
      'Некорректное время заказа',
    )
    requireRule(
      order.storeId === request.storeId && order.items.length > 0,
      'invalid_input',
      'Некорректный заказ',
    )
    requireRule(
      sumMoney(order.items.map((item) => item.unitPriceKopecks)) >=
        state.catalog.stores.find((store) => store.id === order.storeId)!.minimumOrderKopecks,
      'invalid_input',
      'Заказ ниже минимума магазина',
    )
    const full = order.items.length === request.items.reduce((sum, item) => sum + item.quantity, 0)
    requireRule(full || request.allowPartial, 'invalid_input', 'Нет согласия на частичный заказ')
    if (order.status === 'issued')
      requireRule(
        request.status === (full ? 'fulfilled' : 'partially_fulfilled'),
        'invalid_input',
        'Неверный итог выдачи',
      )
    unique(
      order.items.map((item) => item.allocationId),
      'единицы заказа',
    )
    for (const item of order.items) {
      const allocation = state.allocations.find((allocation) => allocation.id === item.allocationId)
      requireRule(
        allocation &&
          allocation.orderId === order.id &&
          allocation.requestId === request.id &&
          allocation.itemId === item.itemId &&
          request.items.some(
            (row) => row.id === item.itemId && row.product.id === item.productId,
          ) &&
          item.unitPriceKopecks <= allocation.amountKopecks &&
          item.unitPriceKopecks > 0,
        'invalid_input',
        'Некорректная позиция заказа',
      )
      requireRule(
        allocation.status ===
          (order.status === 'cancelled'
            ? 'released'
            : order.status === 'issued'
              ? 'issued'
              : 'ordered'),
        'invalid_input',
        'Состояния заказа и распределения расходятся',
      )
      if (order.status !== 'cancelled')
        requireRule(
          allocation.finalKopecks === item.unitPriceKopecks,
          'invalid_input',
          'Стоимость заказа расходится с распределением',
        )
    }
    const token = state.pickupTokens.find((token) => token.orderId === order.id)
    const evidence = state.evidence.filter((entry) => entry.orderId === order.id)
    requireRule(
      (order.status !== 'ready' && order.status !== 'issued') || token,
      'invalid_input',
      'Нет номера выдачи',
    )
    requireRule(
      evidence.length === (order.status === 'issued' ? 1 : 0) &&
        (order.status !== 'issued' || token?.redeemedAt === evidence[0]?.issuedAt),
      'invalid_input',
      'Нарушен факт выдачи',
    )
    requireRule(
      order.status === 'issued'
        ? ['fulfilled', 'partially_fulfilled'].includes(request.status)
        : order.status === 'cancelled'
          ? request.status === 'closed'
          : request.status === 'ordered',
      'invalid_input',
      'Заказ расходится с заявкой',
    )
  }
  unique(
    state.orders.map((order) => order.requestId),
    'заказ заявки',
  )
  for (const token of state.pickupTokens)
    requireRule(
      state.orders.some(
        (order) =>
          order.id === token.orderId &&
          ['ready', 'issued', 'cancelled'].includes(order.status) &&
          (order.status === 'issued' ? token.redeemedAt !== null : token.redeemedAt === null),
      ) &&
        (!token.redeemedAt || timestamp(token.redeemedAt) < timestamp(token.expiresAt)),
      'invalid_input',
      'Некорректный номер выдачи',
    )
  for (const evidence of state.evidence) {
    const order = state.orders.find((order) => order.id === evidence.orderId)
    requireRule(
      order &&
        state.users.some(
          (user) =>
            user.id === evidence.actorId &&
            user.roles.includes('store') &&
            user.storeId === order.storeId,
        ) &&
        timestamp(evidence.issuedAt) >= timestamp(order.createdAt) &&
        timestamp(evidence.issuedAt) <= timestamp(state.updatedAt),
      'invalid_input',
      'Некорректное подтверждение',
    )
  }
  for (const residual of state.residuals)
    requireRule(
      state.allocations.some((allocation) => allocation.id === residual.allocationId),
      'invalid_input',
      'Неизвестный остаток',
    )
  for (const event of state.events)
    requireRule(
      event.revision <= state.revision &&
        state.users.some(
          (user) => user.id === event.actorId && user.roles.includes(event.actorRole),
        ) &&
        timestamp(event.at) <= timestamp(state.updatedAt),
      'invalid_input',
      'Некорректный журнал',
    )
  for (const receipt of Object.values(state.receipts))
    requireRule(
      receipt.revision <= state.revision &&
        receipt.eventIds.length > 0 &&
        receipt.eventIds.every((id) =>
          state.events.some((event) => event.id === id && event.revision === receipt.revision),
        ),
      'invalid_input',
      'Некорректная квитанция команды',
    )
  return state
}
