// Small runtime decoder. No browser, React or external validation dependency.
import type { AidRequest, Product, RequestItem } from './model'
import { roles } from './model'
import type {
  Allocation,
  AuditEvent,
  CatalogData,
  CommandReceipt,
  Contribution,
  DemoState,
  FulfillmentEvidence,
  ManagedRequest,
  Order,
  OrderItem,
  Payment,
  PickupToken,
  ProgramRules,
  RequestException,
  Reservation,
  ResidualEntry,
  StockSnapshot,
  Store,
  User,
  VerificationRule,
} from './core-model'
import { assertNonNegativeInteger } from './money'
import { requireRule, timestamp } from './rules'

type Decoder<T> = (value: unknown) => T
const text: Decoder<string> = (value) => {
  requireRule(typeof value === 'string', 'invalid_input', 'Ожидается строка')
  return value
}
const bool: Decoder<boolean> = (value) => {
  requireRule(typeof value === 'boolean', 'invalid_input', 'Ожидается boolean')
  return value
}
const integer: Decoder<number> = (value) => {
  requireRule(typeof value === 'number', 'invalid_input', 'Ожидается число')
  assertNonNegativeInteger(value)
  return value
}
const iso: Decoder<string> = (value) => {
  const result = text(value)
  timestamp(result)
  return result
}
function enumeration<T extends string>(values: readonly T[]): Decoder<T> {
  return (value) => {
    requireRule(
      typeof value === 'string' && values.includes(value as T),
      'invalid_input',
      'Неизвестное значение перечисления',
    )
    return value as T
  }
}
function array<T>(decode: Decoder<T>): Decoder<T[]> {
  return (value) => {
    requireRule(Array.isArray(value), 'invalid_input', 'Ожидается массив')
    return value.map(decode)
  }
}
function nullable<T>(decode: Decoder<T>): Decoder<T | null> {
  return (value) => (value === null ? null : decode(value))
}
function shape<T>(fields: { [K in keyof T]: Decoder<T[K]> }): Decoder<T> {
  return (value) => {
    requireRule(
      typeof value === 'object' && value !== null && !Array.isArray(value),
      'invalid_input',
      'Ожидается объект',
    )
    const source = value as Record<string, unknown>
    requireRule(
      Object.keys(source).length === Object.keys(fields).length &&
        Object.keys(source).every((key) => Object.hasOwn(fields, key)),
      'invalid_input',
      'Неверные поля схемы',
    )
    return Object.fromEntries(
      Object.entries(fields).map(([key, decoder]) => [
        key,
        (decoder as Decoder<unknown>)(source[key]),
      ]),
    ) as T
  }
}
function record<T>(decode: Decoder<T>): Decoder<Record<string, T>> {
  return (value) => {
    requireRule(
      typeof value === 'object' && value !== null && !Array.isArray(value),
      'invalid_input',
      'Ожидается словарь',
    )
    return Object.fromEntries(Object.entries(value).map(([key, entry]) => [key, decode(entry)]))
  }
}
const product = shape<Product>({
  id: text,
  sku: text,
  name: text,
  pack: text,
  category: enumeration(['grains', 'dairy', 'other']),
  unitPriceKopecks: integer,
})
const store = shape<Store>({
  id: text,
  city: text,
  address: text,
  assemblyEnabled: bool,
  minimumOrderKopecks: integer,
})
const stock = shape<StockSnapshot>({
  storeId: text,
  productId: text,
  unitPriceKopecks: integer,
  availableQuantity: integer,
  capturedAt: iso,
})
export const decodeCatalog = shape<CatalogData>({
  products: array(product),
  stores: array(store),
  stock: array(stock),
})
const user = shape<User>({
  id: text,
  roles: array(enumeration(roles)),
  adult: bool,
  organizationId: nullable(text),
  assignedRequestIds: array(text),
  storeId: nullable(text),
})
const item = shape<RequestItem>({
  id: text,
  product,
  quantity: integer,
  fundedQuantity: integer,
  priority: enumeration(['essential', 'desirable']),
  substituteIds: array(text),
})
const exception = shape<RequestException>({
  reason: text,
  actorId: text,
  at: iso,
  limitKopecks: nullable(integer),
  allowAdditionalActive: bool,
  waiveCooldown: bool,
})
const statuses: AidRequest['status'][] = [
  'draft',
  'review',
  'published',
  'funding',
  'fulfillable',
  'ordered',
  'expired',
  'fulfilled',
  'partially_fulfilled',
  'closed',
  'rejected',
]
const request = shape<ManagedRequest>({
  id: text,
  ownerId: text,
  organizationId: text,
  storeId: text,
  city: text,
  status: enumeration(statuses),
  identityVerified: bool,
  needVerified: bool,
  deadline: iso,
  allowPartial: bool,
  revision: integer,
  items: array(item),
  createdAt: iso,
  publishedAt: nullable(iso),
  exception: nullable(exception),
})
const verification = shape<VerificationRule>({ limitKopecks: integer, cooldownDays: integer })
const rules = shape<ProgramRules>({
  unverified: verification,
  identity: verification,
  need: verification,
  both: verification,
  maxLines: integer,
  maxQuantityPerLine: integer,
  maxUnits: integer,
  reservationMinutes: integer,
  pickupHours: integer,
})
const line = shape<Reservation['lines'][number]>({
  requestId: text,
  itemId: text,
  quantity: integer,
  unitPriceKopecks: integer,
})
const reservation = shape<Reservation>({
  id: text,
  contributionId: text,
  lines: array(line),
  expiresAt: iso,
  status: enumeration(['active', 'consumed', 'expired', 'released']),
})
const policy = enumeration(['next_help', 'fund_program', 'refund'] as const)
const contribution = shape<Contribution>({
  id: text,
  donorId: text,
  residualPolicy: policy,
  amountKopecks: integer,
  createdAt: iso,
})
const payment = shape<Payment>({
  id: text,
  contributionId: text,
  amountKopecks: integer,
  status: enumeration(['initiated', 'confirmed', 'failed']),
  confirmedAt: nullable(iso),
})
const allocation = shape<Allocation>({
  id: text,
  contributionId: text,
  requestId: text,
  itemId: text,
  amountKopecks: integer,
  status: enumeration(['funded', 'ordered', 'issued', 'released']),
  orderId: nullable(text),
  finalKopecks: nullable(integer),
})
const orderItem = shape<OrderItem>({
  allocationId: text,
  itemId: text,
  productId: text,
  unitPriceKopecks: integer,
})
const order = shape<Order>({
  id: text,
  requestId: text,
  storeId: text,
  status: enumeration(['created', 'assembling', 'ready', 'issued', 'cancelled']),
  createdAt: iso,
  items: array(orderItem),
})
const pickup = shape<PickupToken>({
  orderId: text,
  number: text,
  expiresAt: iso,
  redeemedAt: nullable(iso),
})
const evidence = shape<FulfillmentEvidence>({
  id: text,
  orderId: text,
  actorId: text,
  issuedAt: iso,
})
const residual = shape<ResidualEntry>({
  id: text,
  allocationId: text,
  amountKopecks: integer,
  policy,
  status: enumeration(['pending', 'processed']),
})
const event = shape<AuditEvent>({
  id: text,
  commandId: text,
  actorId: text,
  actorRole: enumeration(roles),
  aggregateId: text,
  type: text,
  at: iso,
  revision: integer,
  reason: nullable(text),
})
const receipt = shape<CommandReceipt>({
  fingerprint: text,
  revision: integer,
  entityId: text,
  eventIds: array(text),
})
export const decodeState = shape<DemoState>({
  revision: integer,
  updatedAt: iso,
  users: array(user),
  catalog: decodeCatalog,
  rules,
  requests: array(request),
  reservations: array(reservation),
  contributions: array(contribution),
  payments: array(payment),
  allocations: array(allocation),
  orders: array(order),
  pickupTokens: array(pickup),
  evidence: array(evidence),
  residuals: array(residual),
  events: array(event),
  receipts: record(receipt),
})
