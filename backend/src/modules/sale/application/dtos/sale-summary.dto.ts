import { ApiProperty } from '@nestjs/swagger'

export class SaleDailyRowDto {
  @ApiProperty({
    type: String,
    example: '2026-11-20',
    description: 'Dia da venda.'
  })
  day: string

  @ApiProperty({ type: String })
  resellerId: string

  @ApiProperty({ type: String })
  resellerName: string

  @ApiProperty({ type: 'number' })
  count: number

  @ApiProperty({ type: String, example: '1224.00' })
  totalAmount: string

  @ApiProperty({ type: 'number', description: 'Peças vendidas.' })
  pieces: number
}

export class SaleStatusRowDto {
  @ApiProperty({ type: String })
  status: string

  @ApiProperty({ type: 'number' })
  count: number

  @ApiProperty({ type: String, example: '1224.00' })
  totalAmount: string

  @ApiProperty({
    type: String,
    example: '300.00',
    description: 'Saldo a receber das parcelas em aberto.'
  })
  outstanding: string

  @ApiProperty({
    type: 'number',
    description: 'Vendas com saldo maior que zero.'
  })
  openCount: number
}

export class SaleOverdueItemDto {
  @ApiProperty({ type: String })
  id: string

  @ApiProperty({ type: String, nullable: true })
  customerId: string | null

  @ApiProperty({ type: String })
  customerName: string

  @ApiProperty({ type: String })
  resellerName: string

  @ApiProperty({ type: String, example: '2026-10-05' })
  saleDate: string

  @ApiProperty({ type: String, example: '300.00' })
  outstanding: string
}

/** Vendas agregadas (sem baixar venda por venda). */
export class SaleSummaryDto {
  @ApiProperty({
    type: [SaleDailyRowDto],
    description:
      'Vendas que valem (sem pendentes nem canceladas), por dia e revendedora, nos últimos 6 meses.'
  })
  daily: SaleDailyRowDto[]

  @ApiProperty({
    type: [SaleStatusRowDto],
    description: 'Totais por status, sem recorte de data.'
  })
  byStatus: SaleStatusRowDto[]

  @ApiProperty({
    type: [SaleOverdueItemDto],
    description: 'As 20 atrasadas de maior saldo.'
  })
  topOverdue: SaleOverdueItemDto[]
}

export class CustomerPurchaseDto {
  @ApiProperty({ type: String })
  customerId: string

  @ApiProperty({ type: String, example: '2026-01-10' })
  first: string

  @ApiProperty({ type: String, example: '2026-11-20' })
  last: string

  @ApiProperty({ type: 'number' })
  count: number

  @ApiProperty({ type: String, example: '1224.00' })
  total: string
}

export class RecentPurchaseDto {
  @ApiProperty({ type: String })
  customerId: string

  @ApiProperty({ type: String, example: '2026-11-20' })
  day: string
}

/** Compras por cliente (sem canceladas) e compradoras por dia nos últimos 6 meses. */
export class CustomerPurchaseFactsDto {
  @ApiProperty({ type: [CustomerPurchaseDto] })
  customers: CustomerPurchaseDto[]

  @ApiProperty({ type: [RecentPurchaseDto] })
  recent: RecentPurchaseDto[]
}
