import type { DomainCommand } from './commands'
import type { Actor, CatalogData, CommandReceipt, DemoState, Result } from './core-model'
import type { Suggestion } from './allocation'
import type { PublicBasket } from './model'
import type {
  auditLog,
  contributionView,
  moderationRequests,
  recipientRequests,
  recipientPickup,
  retailerOrders,
  reportingTotals,
  requestDetail,
  readyRequests,
  contributionsFor,
} from './views'

export interface Clock {
  now(): string
}
export interface LoadedSnapshot {
  state: DemoState
  source: 'fresh' | 'loaded' | 'migrated' | 'recovered'
  storageMode: 'persistent' | 'memory'
  warning: string | null
}
export interface SnapshotStore {
  load(): Promise<LoadedSnapshot>
  save(state: DemoState): Promise<void>
}
export interface CommandOutcome {
  receipt: CommandReceipt
  replayed: boolean
  revision: number
}
// HTTP implementation can replace this contract; only demo diagnostics return a whole snapshot.
export interface AidApplicationPort {
  version(): Promise<number>
  execute(command: DomainCommand): Promise<Result<CommandOutcome>>
  publicBaskets(): Promise<PublicBasket[]>
  suggest(budgetKopecks: number): Promise<Result<Suggestion>>
  catalog(): Promise<CatalogData>
  ownRequests(actor: Actor): Promise<ReturnType<typeof recipientRequests>>
  request(actor: Actor, id: string): Promise<ReturnType<typeof requestDetail>>
  readyRequests(actor: Actor, storeId: string): Promise<ReturnType<typeof readyRequests>>
  contributions(actor: Actor): Promise<ReturnType<typeof contributionsFor>>
  pickup(actor: Actor, orderId: string): Promise<ReturnType<typeof recipientPickup>>
  moderation(actor: Actor): Promise<ReturnType<typeof moderationRequests>>
  contribution(actor: Actor, id: string): Promise<ReturnType<typeof contributionView>>
  storeOrders(actor: Actor, storeId: string): Promise<ReturnType<typeof retailerOrders>>
  totals(actor: Actor): Promise<ReturnType<typeof reportingTotals>>
  audit(actor: Actor, requestId: string): Promise<ReturnType<typeof auditLog>>
}
export interface DemoApplicationPort extends AidApplicationPort {
  readonly storageMode: LoadedSnapshot['storageMode']
  readonly recovery: Omit<LoadedSnapshot, 'state'>
  inspectDemo(): Promise<DemoState>
  reset(): Promise<Result<{ revision: number }>>
}
