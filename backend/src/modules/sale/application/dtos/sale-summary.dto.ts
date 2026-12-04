import { ApiProperty } from '@nestjs/swagger'

export class SaleDailyRowDto {
  @ApiProperty({
    type: String,
    example: '2026-11-20',
    description: 'Dia da venda.'
  })
  day: string

  @ApiProperty({ type: 'number' })
  count: number

  @ApiProperty({ type: String, example: '1224.00' })
  totalAmount: string

  @ApiProperty({ type: 'number', description: 'Peças vendidas.' })
  pieces: number
}

export class SaleResellerRowDto {
  @ApiProperty({ type: String })
  resellerId: string

  @ApiProperty({ type: String })
  resellerName: string

  @ApiProperty({ type: 'number' })
  count: number

  @ApiProperty({ type: String, example: '1224.00' })
  totalAmount: string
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
      'Vendas que valem (sem pendentes nem canceladas), por dia, nos últimos 6 meses.'
  })
  daily: SaleDailyRowDto[]

  @ApiProperty({
    type: [SaleResellerRowDto],
    description:
      'Faturamento do mês corrente por revendedora, maior primeiro (ranking).'
  })
  byReseller: SaleResellerRowDto[]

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

export class BuyersByMonthDto {
  @ApiProperty({ type: String, example: '2026-11' })
  month: string

  @ApiProperty({ type: 'number', description: 'Compradoras distintas no mês.' })
  buyers: number
}

/** Compras agregadas por cliente (sem canceladas), em números prontos. */
export class CustomerPurchaseFactsDto {
  @ApiProperty({
    type: 'number',
    description: 'Clientes com a 1ª compra neste mês.'
  })
  newThisMonth: number

  @ApiProperty({
    type: 'number',
    description: 'Clientes com 2 ou mais compras.'
  })
  recurring: number

  @ApiProperty({
    type: 'number',
    description: 'Compradoras distintas no mês, do dia 1 até hoje.'
  })
  buyersThisMonth: number

  @ApiProperty({
    type: 'number',
    description:
      'Compradoras distintas no mês anterior, do dia 1 até o mesmo dia.'
  })
  buyersPreviousMonth: number

  @ApiProperty({
    type: [BuyersByMonthDto],
    description: 'Compradoras distintas por mês, últimos 6 meses.'
  })
  buyersByMonth: BuyersByMonthDto[]
}
