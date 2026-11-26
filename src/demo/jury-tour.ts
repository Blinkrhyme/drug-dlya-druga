import type { AidApplicationPort, CommandOutcome } from '../domain/ports'
import type { Actor, Result } from '../domain/core-model'
import type { Action } from '../domain/commands'

const recipient: Actor = { userId: 'recipient-3', role: 'recipient' }
const partner: Actor = { userId: 'partner-1', role: 'partner' }
const fund: Actor = { userId: 'fund-1', role: 'fund' }
const donor: Actor = { userId: 'donor-1', role: 'donor' }
const store: Actor = { userId: 'staff-store-1', role: 'store' }
export const tourSteps = [
  ['Получатель', 'Создать и подать заявку'],
  ['Партнёр', 'Подтвердить потребность'],
  ['Благотворитель', 'Выбрать товары двух корзин'],
  ['Благотворитель', 'Подтвердить тестовый платёж'],
  ['Магазин', 'Переоценить и собрать заказы'],
  ['Получатель', 'Получить одноразовый код'],
  ['Магазин', 'Подтвердить получение'],
  ['Магазин', 'Проверить повторный код'],
  ['Фонд', 'Увидеть финансовый результат'],
] as const
export const tourRoles = [
  'recipient',
  'partner',
  'donor',
  'donor',
  'store',
  'recipient',
  'store',
  'store',
  'fund',
] as const
export function tourIds(session: string) {
  return {
    request: `tour-${session}`,
    contribution: `tour-pay-${session}`,
    order: `tour-new-${session}`,
    otherOrder: `tour-other-${session}`,
  }
}
export async function readTour(
  api: AidApplicationPort,
  session: string,
  codeSeen: boolean,
  repeatRejected: boolean,
) {
  const ids = tourIds(session)
  const requestResult = await api.request(recipient, ids.request)
  if (!requestResult.ok && requestResult.error.code !== 'not_found')
    throw new Error(requestResult.error.message)
  const request = requestResult.ok ? requestResult.value.request : null
  const contributionResult = await api.contribution(donor, ids.contribution)
  const contribution = contributionResult.ok ? contributionResult.value : null
  const ordersResult = await api.storeOrders(store, 'store-1')
  if (!ordersResult.ok) throw new Error(ordersResult.error.message)
  const orders = ordersResult.value.filter((order) =>
    [ids.order, ids.otherOrder].includes(order.id),
  )
  const pickupResult = orders.some((order) => order.id === ids.order)
    ? await api.pickup(recipient, ids.order)
    : null
  const pickup = pickupResult?.ok ? pickupResult.value : null
  if (
    contribution?.paymentStatus === 'failed' ||
    orders.some((order) => order.status === 'cancelled') ||
    (request && ['closed', 'rejected', 'expired'].includes(request.status))
  )
    throw new Error(
      'Сценарий изменён в кабинетах: платёж или исполнение остановлены. Начните новый тур со сбросом, чтобы пройти полный цикл.',
    )
  const step =
    !request || request.status === 'draft'
      ? 0
      : request.status === 'review'
        ? 1
        : !contribution
          ? 2
          : contribution.paymentStatus === 'initiated'
            ? 3
            : orders.length !== 2 ||
                orders.some((order) => ['created', 'assembling'].includes(order.status))
              ? 4
              : !codeSeen
                ? 5
                : orders.some((order) => order.status !== 'issued')
                  ? 6
                  : !repeatRejected
                    ? 7
                    : 8
  const reportResult = step === 8 ? await api.totals(fund) : null
  if (reportResult && !reportResult.ok) throw new Error(reportResult.error.message)
  return {
    step,
    request,
    contribution,
    orders,
    pickup,
    report: reportResult?.ok ? reportResult.value : null,
  }
}
export async function performTourStep({
  api,
  session,
  step,
  execute,
}: {
  api: AidApplicationPort
  session: string
  step: number
  execute: (action: Action, actor: Actor, commandId: string) => Promise<Result<CommandOutcome>>
}) {
  const ids = tourIds(session)
  async function must(action: Action, actor: Actor, key: string) {
    const result = await execute(action, actor, `tour-${session}-${key}`)
    if (!result.ok) throw new Error(result.error.message)
    return result.value
  }
  switch (step) {
    case 0:
      await must(
        {
          type: 'create_request',
          requestId: ids.request,
          ownerId: recipient.userId,
          storeId: 'store-1',
          allowPartial: false,
          items: [
            { productId: 'p1', quantity: 1, priority: 'essential', substituteIds: [] },
            { productId: 'p2', quantity: 2, priority: 'essential', substituteIds: [] },
          ],
        },
        recipient,
        'create',
      )
      await must({ type: 'submit_request', requestId: ids.request }, recipient, 'submit')
      break
    case 1:
      await must(
        { type: 'assign_partner', requestId: ids.request, partnerId: partner.userId },
        fund,
        'assign',
      )
      await must(
        {
          type: 'verify_request',
          requestId: ids.request,
          identityVerified: false,
          needVerified: true,
        },
        partner,
        'verify',
      )
      await must(
        { type: 'approve_request', requestId: ids.request, deadline: '2026-12-05T20:59:59.000Z' },
        partner,
        'approve',
      )
      break
    case 2: {
      const baskets = await api.publicBaskets()
      const chosen = [ids.request, '1042'].map((id) => baskets.find((basket) => basket.id === id))
      if (chosen.some((basket) => !basket))
        throw new Error('Корзина тура уже недоступна. Начните новый тур со сбросом данных.')
      await must(
        {
          type: 'initiate_payment',
          contributionId: ids.contribution,
          residualPolicy: 'next_help',
          lines: chosen.flatMap((basket) =>
            basket!.items
              .filter((item) => item.quantity > item.fundedQuantity)
              .map((item) => ({
                requestId: basket!.id,
                itemId: item.id,
                quantity: item.quantity - item.fundedQuantity,
              })),
          ),
        },
        donor,
        'reserve',
      )
      break
    }
    case 3: {
      const contribution = await api.contribution(donor, ids.contribution)
      if (!contribution.ok) throw new Error(contribution.error.message)
      await must(
        {
          type: 'confirm_payment',
          contributionId: ids.contribution,
          amountKopecks: contribution.value.amountKopecks,
        },
        donor,
        'pay',
      )
      break
    }
    case 4:
      await must(
        {
          type: 'update_stock',
          storeId: 'store-1',
          productId: 'p2',
          unitPriceKopecks: 7200,
          availableQuantity: 12,
        },
        store,
        'price',
      )
      for (const [requestId, orderId, key] of [
        [ids.request, ids.order, 'new'],
        ['1042', ids.otherOrder, 'other'],
      ] as const) {
        await must({ type: 'create_order', requestId, orderId }, store, `order-${key}`)
        await must({ type: 'start_assembly', orderId }, store, `assembly-${key}`)
        await must({ type: 'ready_order', orderId }, store, `ready-${key}`)
      }
      break
    case 5:
      return { codeSeen: true, repeatRejected: false }
    case 6: {
      const orders = await api.storeOrders(store, 'store-1')
      if (!orders.ok) throw new Error(orders.error.message)
      for (const orderId of [ids.order, ids.otherOrder]) {
        const code = orders.value.find((order) => order.id === orderId)?.token
        if (!code) throw new Error('Заказ ещё не получил код выдачи.')
        await must(
          { type: 'redeem_pickup', code },
          store,
          `issue-${orderId === ids.order ? 'new' : 'other'}`,
        )
      }
      break
    }
    case 7: {
      const pickup = await api.pickup(recipient, ids.order)
      if (!pickup.ok || !pickup.value.pickup) throw new Error('Не найден номер получения.')
      const result = await execute(
        { type: 'redeem_pickup', code: pickup.value.pickup.number },
        store,
        `tour-${session}-repeat`,
      )
      if (result.ok || result.error.code !== 'already_redeemed')
        throw new Error('Ожидался отказ повторной выдачи. Проверьте состояние заказа.')
      return { codeSeen: true, repeatRejected: true }
    }
  }
  return { codeSeen: step >= 5, repeatRejected: false }
}
