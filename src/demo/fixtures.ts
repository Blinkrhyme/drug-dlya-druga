import { catalog } from '../data/catalog'
import type { AidRequest } from '../domain/model'
import { toPublicBasket } from '../domain/public-basket'

const request: AidRequest = {
  id: '1042',
  ownerId: 'demo-recipient',
  organizationId: 'demo-fund',
  storeId: 'demo-store',
  city: 'Москва',
  status: 'funding',
  identityVerified: true,
  needVerified: false,
  deadline: '2026-12-03T20:59:59Z',
  allowPartial: false,
  revision: 1,
  items: catalog.map((product, index) => ({
    id: `item-${product.id}`,
    product,
    quantity: index === 1 || index === 2 ? 2 : 1,
    fundedQuantity: index === 0 || index === 3 ? 1 : 0,
    priority: index === 5 ? 'desirable' : 'essential',
    substituteIds: [],
  })),
}

// Публичные компоненты получают только DTO; приватных обстоятельств в фикстуре нет.
export const sampleBasket = toPublicBasket(request)
