import type { AidRequest, Product, ResidualPolicy, Role } from './model'

export interface User {
  id: string
  roles: Role[]
  adult: boolean
  organizationId: string | null
  assignedRequestIds: string[]
  storeId: string | null
}
export interface Store {
  id: string
  city: string
  address: string
  assemblyEnabled: boolean
  minimumOrderKopecks: number
}
export interface StockSnapshot {
  storeId: string
  productId: string
  unitPriceKopecks: number
  availableQuantity: number
  capturedAt: string
}
export interface CatalogData {
  products: Product[]
  stores: Store[]
  stock: StockSnapshot[]
}
export interface RequestException {
  reason: string
  actorId: string
  at: string
  limitKopecks: number | null
  allowAdditionalActive: boolean
  waiveCooldown: boolean
}
export interface ManagedRequest extends AidRequest {
  createdAt: string
  publishedAt: string | null
  exception: RequestException | null
}
export interface VerificationRule {
  limitKopecks: number
  cooldownDays: number
}
export interface ProgramRules {
  unverified: VerificationRule
  identity: VerificationRule
  need: VerificationRule
  both: VerificationRule
  maxLines: number
  maxQuantityPerLine: number
  maxUnits: number
  reservationMinutes: number
  pickupHours: number
}
export interface SelectionLine {
  requestId: string
  itemId: string
  quantity: number
}
export interface Reservation {
  id: string
  contributionId: string
  lines: (SelectionLine & { unitPriceKopecks: number })[]
  expiresAt: string
  status: 'active' | 'consumed' | 'expired' | 'released'
}
export interface Contribution {
  id: string
  donorId: string
  residualPolicy: ResidualPolicy
  amountKopecks: number
  createdAt: string
}
export interface Payment {
  id: string
  contributionId: string
  amountKopecks: number
  status: 'initiated' | 'confirmed' | 'failed'
  confirmedAt: string | null
}
// One allocation represents exactly one product unit, without fractional rounding.
export interface Allocation {
  id: string
  contributionId: string
  requestId: string
  itemId: string
  amountKopecks: number
  status: 'funded' | 'ordered' | 'issued' | 'released'
  orderId: string | null
  finalKopecks: number | null
}
export interface OrderItem {
  allocationId: string
  itemId: string
  productId: string
  unitPriceKopecks: number
}
export interface Order {
  id: string
  requestId: string
  storeId: string
  status: 'created' | 'assembling' | 'ready' | 'issued' | 'cancelled'
  createdAt: string
  items: OrderItem[]
}
export interface PickupToken {
  orderId: string
  number: string
  expiresAt: string
  redeemedAt: string | null
}
export interface FulfillmentEvidence {
  id: string
  orderId: string
  actorId: string
  issuedAt: string
}
export interface ResidualEntry {
  id: string
  allocationId: string
  amountKopecks: number
  policy: ResidualPolicy
  status: 'pending' | 'processed'
}
export interface AuditEvent {
  id: string
  commandId: string
  actorId: string
  actorRole: Role
  aggregateId: string
  type: string
  at: string
  revision: number
  reason: string | null
}
export interface CommandReceipt {
  fingerprint: string
  revision: number
  entityId: string
  eventIds: string[]
}
export interface DemoState {
  revision: number
  updatedAt: string
  users: User[]
  catalog: CatalogData
  rules: ProgramRules
  requests: ManagedRequest[]
  reservations: Reservation[]
  contributions: Contribution[]
  payments: Payment[]
  allocations: Allocation[]
  orders: Order[]
  pickupTokens: PickupToken[]
  evidence: FulfillmentEvidence[]
  residuals: ResidualEntry[]
  events: AuditEvent[]
  receipts: Record<string, CommandReceipt>
}
export interface Actor {
  userId: string
  role: Role
}
export type ErrorCode =
  | 'invalid_input'
  | 'not_found'
  | 'forbidden'
  | 'invalid_transition'
  | 'limit_exceeded'
  | 'active_request'
  | 'cooldown'
  | 'deadline_expired'
  | 'unavailable'
  | 'reservation_expired'
  | 'amount_mismatch'
  | 'partial_forbidden'
  | 'minimum_order'
  | 'price_increased'
  | 'already_redeemed'
  | 'token_expired'
  | 'revision_conflict'
  | 'idempotency_conflict'
  | 'storage_unavailable'
export interface DomainFailure {
  code: ErrorCode
  message: string
}
export type Result<T> = { ok: true; value: T } | { ok: false; error: DomainFailure }
