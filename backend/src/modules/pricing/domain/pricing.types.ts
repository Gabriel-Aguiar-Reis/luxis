import type { UUID } from 'crypto'

export interface CartLine {
  productModelId: UUID
  quantity: number
}

/** `unitPrice` em string com duas casas (ex.: "160.00"). */
export interface QuotedLine extends CartLine {
  unitPrice: string
}

export interface CheckoutQuote {
  lines: QuotedLine[]
  unavailable: UUID[]
}

export const PRICING_SERVICE = 'PricingService'
