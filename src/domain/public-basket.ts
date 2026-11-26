import type { AidRequest, PublicBasket } from './model'
import { lineTotal, sumMoney } from './money'

export function toPublicBasket(request: AidRequest): PublicBasket {
  const items = request.items.map((item) => {
    lineTotal(item.product.unitPriceKopecks, item.quantity)
    lineTotal(item.product.unitPriceKopecks, item.fundedQuantity)
    if (item.fundedQuantity > item.quantity) throw new RangeError('Оплачено больше, чем запрошено')
    return {
      id: item.id,
      name: item.product.name,
      pack: item.product.pack,
      quantity: item.quantity,
      fundedQuantity: item.fundedQuantity,
      availableQuantity: item.quantity - item.fundedQuantity,
      unitPriceKopecks: item.product.unitPriceKopecks,
      priority: item.priority,
    }
  })
  return {
    id: request.id,
    city: request.city,
    identityVerified: request.identityVerified,
    needVerified: request.needVerified,
    deadline: request.deadline,
    items,
    totalKopecks: sumMoney(items.map((item) => lineTotal(item.unitPriceKopecks, item.quantity))),
    fundedKopecks: sumMoney(
      items.map((item) => lineTotal(item.unitPriceKopecks, item.fundedQuantity)),
    ),
  }
}
