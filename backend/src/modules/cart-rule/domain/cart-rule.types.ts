import type { UUID } from 'crypto'

export enum CartRuleKind {
  ORDER_DISCOUNT = 'ORDER_DISCOUNT',
  BUY_X_GET_Y = 'BUY_X_GET_Y',
  BUNDLE = 'BUNDLE'
}

export interface CartRuleScope {
  models: UUID[]
  categories: UUID[]
  all: boolean
}

export interface OrderDiscountTier {
  by: 'ITEMS' | 'TOTAL'
  min: string
  value: string
}

export interface OrderDiscountParams {
  discountKind: 'PERCENT' | 'AMOUNT'
  value: string
  maxDiscount?: string
  tiers?: OrderDiscountTier[]
}

export interface BuyXGetYParams {
  buy: number
  get: number
  percentOff: string
}

export interface BundleParams {
  items: { productModelId: UUID; quantity: number }[]
  bundlePrice: string
}

export type CartRuleParams = OrderDiscountParams | BuyXGetYParams | BundleParams
