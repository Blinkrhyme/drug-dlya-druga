import source from '../data/demo-catalog.json' with { type: 'json' }
import { demoRules } from '../data/program-rules'
import type { CatalogData, DemoState, ManagedRequest, User } from '../domain/core-model'
import { assertState, validateCatalog } from '../domain/invariants'

export const demoEpoch = '2026-11-26T09:00:00.000Z'
export function createDemoSeed(catalogInput: unknown = source): DemoState {
  const catalog: CatalogData = validateCatalog(catalogInput)
  const users: User[] = [
    {
      id: 'donor-1',
      roles: ['donor'],
      adult: true,
      organizationId: null,
      assignedRequestIds: [],
      storeId: null,
    },
    {
      id: 'donor-2',
      roles: ['donor'],
      adult: true,
      organizationId: null,
      assignedRequestIds: [],
      storeId: null,
    },
    ...['recipient-1', 'recipient-2', 'recipient-3'].map(
      (id): User => ({
        id,
        roles: ['recipient', 'donor'],
        adult: true,
        organizationId: 'demo-fund',
        assignedRequestIds: [],
        storeId: null,
      }),
    ),
    {
      id: 'fund-1',
      roles: ['fund'],
      adult: true,
      organizationId: 'demo-fund',
      assignedRequestIds: [],
      storeId: null,
    },
    {
      id: 'partner-1',
      roles: ['partner'],
      adult: true,
      organizationId: 'demo-fund',
      assignedRequestIds: ['1048'],
      storeId: null,
    },
    ...catalog.stores.map(
      (store): User => ({
        id: `staff-${store.id}`,
        roles: ['store'],
        adult: true,
        organizationId: null,
        assignedRequestIds: [],
        storeId: store.id,
      }),
    ),
  ]
  function request(
    id: string,
    ownerId: string,
    storeId: string,
    products: [string, number][],
    publishedAt: string | null,
    allowPartial: boolean,
  ): ManagedRequest {
    return {
      id,
      ownerId,
      storeId,
      organizationId: 'demo-fund',
      city: catalog.stores.find((store) => store.id === storeId)!.city,
      status: publishedAt ? 'published' : 'draft',
      identityVerified: publishedAt !== null && id === '1042',
      needVerified: publishedAt !== null && id === '1045',
      deadline: '2026-12-03T20:59:59.000Z',
      allowPartial,
      revision: 0,
      createdAt: publishedAt ?? demoEpoch,
      publishedAt,
      exception: null,
      items: products.map(([productId, quantity], index) => {
        const product = catalog.products.find((product) => product.id === productId)
        const stock = catalog.stock.find(
          (stock) => stock.storeId === storeId && stock.productId === productId,
        )
        if (!product || !stock) throw new Error(`В seed отсутствует ${storeId}/${productId}`)
        return {
          id: `${id}-${product.id}`,
          product: { ...product, unitPriceKopecks: stock.unitPriceKopecks },
          quantity,
          fundedQuantity: 0,
          priority: index === products.length - 1 ? 'desirable' : 'essential',
          substituteIds: [],
        }
      }),
    }
  }
  return assertState({
    revision: 0,
    updatedAt: demoEpoch,
    users,
    catalog,
    rules: structuredClone(demoRules),
    requests: [
      request(
        '1042',
        'recipient-1',
        'store-1',
        [
          ['p1', 1],
          ['p2', 2],
          ['p6', 1],
        ],
        '2026-11-19T09:00:00.000Z',
        false,
      ),
      request(
        '1045',
        'recipient-2',
        'store-2',
        [
          ['p7', 2],
          ['p8', 1],
        ],
        '2026-11-23T09:00:00.000Z',
        true,
      ),
      request(
        '1048',
        'recipient-3',
        'store-1',
        [
          ['p3', 1],
          ['p4', 2],
        ],
        null,
        false,
      ),
    ],
    contributions: [],
    reservations: [],
    payments: [],
    allocations: [],
    orders: [],
    pickupTokens: [],
    evidence: [],
    residuals: [],
    events: [],
    receipts: {},
  })
}
