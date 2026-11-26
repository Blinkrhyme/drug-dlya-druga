import type { DemoState, SelectionLine } from './core-model'
import { lineTotal, sumMoney } from './money'
import { freeStock, positiveInteger, reservedQuantity, timestamp } from './rules'

export interface Suggestion {
  lines: (SelectionLine & { unitPriceKopecks: number; reasons: string[] })[]
  amountKopecks: number
  unspentBudgetKopecks: number
}
export function suggestAllocation(
  state: DemoState,
  budgetKopecks: number,
  now: string,
): Suggestion {
  positiveInteger(budgetKopecks, 'Бюджет')
  timestamp(now)
  const candidates = state.requests
    .filter(
      (request) =>
        ['published', 'funding'].includes(request.status) &&
        timestamp(request.deadline) > timestamp(now),
    )
    .flatMap((request) => {
      const store = state.catalog.stores.find((store) => store.id === request.storeId)!
      if (!store.assemblyEnabled) return []
      const stockFor = (productId: string) =>
        state.catalog.stock.find(
          (stock) => stock.storeId === store.id && stock.productId === productId,
        )!
      // A basket requiring a price revision cannot currently be fulfilled at its quoted prices.
      if (
        request.items.some(
          (item) => stockFor(item.product.id).unitPriceKopecks > item.product.unitPriceKopecks,
        )
      )
        return []
      const remaining = request.items.map((item) => ({
        item,
        quantity: Math.max(
          0,
          item.quantity - item.fundedQuantity - reservedQuantity(state, request.id, item.id, now),
        ),
      }))
      // A full-only basket with a currently impossible unit is not advertised as executable.
      if (
        !request.allowPartial &&
        remaining.some(
          ({ item, quantity }) =>
            quantity > freeStock(state, store.id, item.product.id, now) ||
            item.fundedQuantity > stockFor(item.product.id).availableQuantity,
        )
      )
        return []
      const possible = sumMoney(
        remaining.map(({ item, quantity }) =>
          lineTotal(
            stockFor(item.product.id).unitPriceKopecks,
            Math.min(quantity, freeStock(state, store.id, item.product.id, now)),
          ),
        ),
      )
      const funded = sumMoney(
        request.items.map((item) =>
          lineTotal(
            stockFor(item.product.id).unitPriceKopecks,
            Math.min(item.fundedQuantity, stockFor(item.product.id).availableQuantity),
          ),
        ),
      )
      if (funded + possible < store.minimumOrderKopecks) return []
      const remainder = sumMoney(
        remaining.map(({ item, quantity }) => lineTotal(item.product.unitPriceKopecks, quantity)),
      )
      return remaining
        .filter(({ quantity }) => quantity > 0)
        .map(({ item, quantity }) => ({
          request,
          item,
          quantity,
          closes: remainder <= budgetKopecks,
          remainder,
        }))
    })
    .sort(
      (a, b) =>
        Number(b.item.priority === 'essential') - Number(a.item.priority === 'essential') ||
        timestamp(a.request.publishedAt ?? a.request.createdAt) -
          timestamp(b.request.publishedAt ?? b.request.createdAt) ||
        Number(b.closes) - Number(a.closes) ||
        a.request.id.localeCompare(b.request.id, 'en') ||
        a.item.id.localeCompare(b.item.id, 'en'),
    )
  let available = budgetKopecks
  const usedStock = new Map<string, number>()
  const lines: Suggestion['lines'] = []
  for (const candidate of candidates) {
    const { request, item } = candidate
    const key = `${request.storeId}/${item.product.id}`
    const remainingStock = Math.max(
      0,
      freeStock(state, request.storeId, item.product.id, now) - (usedStock.get(key) ?? 0),
    )
    const quantity = Math.min(
      candidate.quantity,
      remainingStock,
      Math.floor(available / item.product.unitPriceKopecks),
    )
    if (quantity === 0) continue
    const reasons = [
      item.priority === 'essential' ? 'Необходимая позиция' : 'Желательная позиция',
      `Ожидает ${Math.max(0, Math.floor((timestamp(now) - timestamp(request.publishedAt ?? request.createdAt)) / 86_400_000))} дн.`,
    ]
    lines.push({
      requestId: request.id,
      itemId: item.id,
      quantity,
      unitPriceKopecks: item.product.unitPriceKopecks,
      reasons,
    })
    available -= lineTotal(item.product.unitPriceKopecks, quantity)
    usedStock.set(key, (usedStock.get(key) ?? 0) + quantity)
  }
  for (const line of lines) {
    const request = state.requests.find((request) => request.id === line.requestId)!
    if (
      request.items.every(
        (item) =>
          item.fundedQuantity +
            (lines.find((line) => line.requestId === request.id && line.itemId === item.id)
              ?.quantity ?? 0) ===
          item.quantity,
      )
    )
      line.reasons.push('Закрывает корзину целиком')
  }
  return { lines, amountKopecks: budgetKopecks - available, unspentBudgetKopecks: available }
}
