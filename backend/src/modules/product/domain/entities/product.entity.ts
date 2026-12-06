import { ProductStatus } from '@/modules/product/domain/enums/product-status.enum'
import { SerialNumber } from '@/modules/product/domain/value-objects/serial-number.vo'
import { Currency } from '@/shared/common/value-object/currency.vo'
import { UUID } from 'crypto'
import { ApiProperty } from '@nestjs/swagger'

export class Product {
  @ApiProperty({ type: String, format: 'uuid' })
  public readonly id: UUID

  @ApiProperty({ type: SerialNumber })
  public serialNumber: SerialNumber

  @ApiProperty({ type: String, format: 'uuid' })
  public modelId: UUID

  @ApiProperty({ type: String, format: 'uuid' })
  public batchId: UUID

  @ApiProperty({ type: Currency })
  public unitCost: Currency

  @ApiProperty({ type: Currency })
  public salePrice: Currency

  @ApiProperty({ enum: ProductStatus, enumName: 'ProductStatus' })
  public status: ProductStatus

  /** Peso próprio da peça (g); só leitura aqui, a escrita é do módulo specs. */
  @ApiProperty({ type: String, nullable: true })
  public measuredWeightG: string | null

  constructor(
    id: UUID,
    serialNumber: SerialNumber,
    modelId: UUID,
    batchId: UUID,
    unitCost: Currency,
    salePrice: Currency,
    status: ProductStatus = ProductStatus.IN_STOCK,
    measuredWeightG: string | null = null
  ) {
    this.id = id
    this.serialNumber = serialNumber
    this.modelId = modelId
    this.batchId = batchId
    this.unitCost = unitCost
    this.salePrice = salePrice
    this.status = status
    this.measuredWeightG = measuredWeightG
  }
}
