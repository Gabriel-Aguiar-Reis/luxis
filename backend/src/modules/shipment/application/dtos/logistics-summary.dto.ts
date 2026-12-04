import { ApiProperty } from '@nestjs/swagger'

const DAY = {
  type: String,
  example: '2026-11-20',
  description: 'Dia (fuso do negócio).'
}

export class ShipmentDailyRowDto {
  @ApiProperty(DAY) day: string
  @ApiProperty({ type: String }) status: string
  @ApiProperty({ type: 'number' }) count: number
  @ApiProperty({ type: 'number', description: 'Peças nos romaneios.' })
  pieces: number
}

export class ShipmentStatusRowDto {
  @ApiProperty({ type: String }) status: string
  @ApiProperty({ type: 'number' }) count: number
  @ApiProperty({ type: 'number' }) pieces: number
  @ApiProperty({
    type: String,
    example: '1224.00',
    description: 'Preço de venda das peças.'
  })
  value: string
}

export class ReturnDailyRowDto {
  @ApiProperty(DAY) day: string
  @ApiProperty({ type: String }) status: string
  @ApiProperty({ type: 'number' }) count: number
  @ApiProperty({
    type: 'number',
    description: 'Peças que seguem valendo (sem recusadas nem canceladas).'
  })
  pieces: number
}

export class ReturnStatusRowDto {
  @ApiProperty({ type: String }) status: string
  @ApiProperty({ type: 'number' }) count: number
  @ApiProperty({ type: 'number' }) pieces: number
}

export class TransferDailyRowDto {
  @ApiProperty(DAY) day: string
  @ApiProperty({ type: String }) status: string
  @ApiProperty({ type: 'number' }) count: number
  @ApiProperty({
    type: String,
    example: '900.00',
    description: 'Valor das peças de fato transferidas.'
  })
  value: string
}

export class TransferStatusRowDto {
  @ApiProperty({ type: String }) status: string
  @ApiProperty({ type: String }) fromResellerId: string
  @ApiProperty({ type: String }) toResellerId: string
  @ApiProperty({ type: 'number' }) count: number
}

export class ShipmentSummaryDto {
  @ApiProperty({
    type: [ShipmentDailyRowDto],
    description: 'Por dia e status, últimos 6 meses.'
  })
  daily: ShipmentDailyRowDto[]
  @ApiProperty({
    type: [ShipmentStatusRowDto],
    description: 'Por status, sem recorte de data.'
  })
  byStatus: ShipmentStatusRowDto[]
}

export class ReturnSummaryDto {
  @ApiProperty({
    type: [ReturnDailyRowDto],
    description: 'Por dia e status, últimos 6 meses.'
  })
  daily: ReturnDailyRowDto[]
  @ApiProperty({
    type: [ReturnStatusRowDto],
    description: 'Por status, sem recorte de data.'
  })
  byStatus: ReturnStatusRowDto[]
}

export class TransferSummaryDto {
  @ApiProperty({
    type: [TransferDailyRowDto],
    description: 'Por dia e status, últimos 6 meses.'
  })
  daily: TransferDailyRowDto[]
  @ApiProperty({
    type: [TransferStatusRowDto],
    description: 'Por status e par de revendedoras, sem recorte de data.'
  })
  byStatus: TransferStatusRowDto[]
}

/** Romaneios, devoluções e transferências agregados (sem baixar registro por registro). */
export class LogisticsSummaryDto {
  @ApiProperty({ type: ShipmentSummaryDto }) shipments: ShipmentSummaryDto
  @ApiProperty({ type: ReturnSummaryDto }) returns: ReturnSummaryDto
  @ApiProperty({ type: TransferSummaryDto }) transfers: TransferSummaryDto
}
