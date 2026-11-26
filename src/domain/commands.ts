import type { Actor } from './core-model'
import type { Priority, ResidualPolicy } from './model'

export interface DraftLine {
  productId: string
  quantity: number
  priority: Priority
  substituteIds: string[]
}
export type Action =
  | { type: 'assign_partner'; requestId: string; partnerId: string }
  | {
      type: 'create_request'
      requestId: string
      ownerId: string
      storeId: string
      allowPartial: boolean
      items: DraftLine[]
    }
  | {
      type: 'edit_request'
      requestId: string
      storeId: string
      allowPartial: boolean
      items: DraftLine[]
    }
  | { type: 'submit_request'; requestId: string }
  | { type: 'verify_request'; requestId: string; identityVerified: boolean; needVerified: boolean }
  | {
      type: 'grant_exception'
      requestId: string
      reason: string
      limitKopecks: number | null
      allowAdditionalActive: boolean
      waiveCooldown: boolean
    }
  | { type: 'approve_request'; requestId: string; deadline: string }
  | { type: 'reject_request'; requestId: string; reason: string }
  | { type: 'expire_request'; requestId: string }
  | { type: 'extend_deadline'; requestId: string; deadline: string }
  | { type: 'close_request'; requestId: string; reason: string }
  | { type: 'prepare_fulfillment'; requestId: string }
  | {
      type: 'initiate_payment'
      contributionId: string
      residualPolicy: ResidualPolicy
      lines: { requestId: string; itemId: string; quantity: number }[]
    }
  | { type: 'confirm_payment'; contributionId: string; amountKopecks: number }
  | { type: 'fail_payment'; contributionId: string }
  | { type: 'expire_reservations' }
  | {
      type: 'update_stock'
      storeId: string
      productId: string
      unitPriceKopecks: number
      availableQuantity: number
    }
  | { type: 'create_order'; orderId: string; requestId: string }
  | { type: 'start_assembly'; orderId: string }
  | { type: 'ready_order'; orderId: string }
  | { type: 'cancel_order'; orderId: string; reason: string }
  | { type: 'redeem_pickup'; code: string }

export interface DomainCommand {
  commandId: string
  expectedRevision: number
  actor: Actor
  action: Action
}
