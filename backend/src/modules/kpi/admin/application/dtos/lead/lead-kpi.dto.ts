import { ApiProperty } from '@nestjs/swagger'

export class LeadKpiSummaryDto {
  @ApiProperty({ type: 'number', description: 'Leads criados no período.' })
  totalLeads: number

  @ApiProperty({ type: 'number', description: 'Leads com status SOLD.' })
  soldLeads: number

  @ApiProperty({
    type: 'number',
    example: 12.5,
    description: 'Leads SOLD / leads recebidos, em % (0 se não houve leads).'
  })
  conversionPercent: number

  @ApiProperty({
    type: 'number',
    nullable: true,
    example: 5400,
    description:
      'Tempo médio, em segundos, entre a criação do lead e a primeira mudança para CONTACTED (nulo se nenhum foi contatado).'
  })
  avgFirstContactSeconds: number | null

  @ApiProperty({
    type: 'number',
    description: 'Leads atendidos pela administração (sem revendedora).'
  })
  adminLeads: number

  @ApiProperty({
    type: 'number',
    example: 20,
    description: 'Parcela dos leads que caiu na administração, em %.'
  })
  adminPercent: number
}

export class LeadsByResellerDto {
  @ApiProperty({ type: String, format: 'uuid' })
  resellerId: string

  @ApiProperty({ type: String, example: 'Maria Silva' })
  resellerName: string

  @ApiProperty({ type: 'number', description: 'Leads recebidos no período.' })
  receivedLeads: number

  @ApiProperty({ type: 'number', description: 'Leads SOLD.' })
  soldLeads: number

  @ApiProperty({
    type: 'number',
    example: 12.5,
    description: 'SOLD / recebidos, em %.'
  })
  conversionPercent: number

  @ApiProperty({
    type: 'number',
    nullable: true,
    description: 'Tempo médio até o primeiro contato, em segundos.'
  })
  avgFirstContactSeconds: number | null
}
