export const roles = ['donor', 'recipient', 'fund', 'partner', 'store'] as const
export type Role = (typeof roles)[number]
export type Priority = 'essential' | 'desirable'
export type ResidualPolicy = 'next_help' | 'fund_program' | 'refund'
export type RequestStatus =
  | 'draft'
  | 'review'
  | 'published'
  | 'funding'
  | 'fulfillable'
  | 'ordered'
  | 'expired'
  | 'fulfilled'
  | 'partially_fulfilled'
  | 'closed'
  | 'rejected'

export interface Product {
  id: string
  sku: string
  name: string
  pack: string
  category: 'grains' | 'dairy' | 'other'
  unitPriceKopecks: number
}

export interface RequestItem {
  id: string
  product: Product
  quantity: number
  fundedQuantity: number
  priority: Priority
  substituteIds: string[]
}

export interface AidRequest {
  id: string
  ownerId: string
  organizationId: string
  storeId: string
  city: string
  status: RequestStatus
  identityVerified: boolean
  needVerified: boolean
  deadline: string
  allowPartial: boolean
  revision: number
  items: RequestItem[]
}

export interface PublicItem {
  id: string
  name: string
  pack: string
  quantity: number
  fundedQuantity: number
  availableQuantity: number
  unitPriceKopecks: number
  priority: Priority
}

export interface PublicBasket {
  id: string
  city: string
  identityVerified: boolean
  needVerified: boolean
  deadline: string
  items: PublicItem[]
  totalKopecks: number
  fundedKopecks: number
}

export interface PrivateRequestCase {
  requestId: string
  situation: string
  description: string
}
