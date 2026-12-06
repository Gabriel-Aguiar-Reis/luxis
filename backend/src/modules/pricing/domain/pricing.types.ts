import type { UUID } from 'crypto'

export interface CartLine {
  productModelId: UUID
  quantity: number
}

/** `unitPrice` em string com duas casas (ex.: "160.00"). */
export interface QuotedLine extends CartLine {
  unitPrice: string
  /** Preço do modelo sem promoção. */
  basePrice: string
  promotionId: UUID | null
  promotionTargetId: UUID | null
}

export interface CheckoutQuote {
  lines: QuotedLine[]
  unavailable: UUID[]
}

export const PRICING_SERVICE = 'PricingService'
