import { Shipment } from '@/modules/shipment/domain/entities/shipment.entity'
import { ShipmentStatus } from '@/modules/shipment/domain/enums/shipment-status.enum'
import { ShipmentRepository } from '@/modules/shipment/domain/repositories/shipment.repository'
import { CreateShipmentDto } from '@/modules/shipment/application/dtos/create-shipment-dto'
import { ShipmentValidations } from '@/modules/shipment/application/services/shipment-products.validator'
import { Injectable, Inject } from '@nestjs/common'
import { DataSource } from 'typeorm'

@Injectable()
export class CreateShipmentUseCase {
  constructor(
    @Inject('ShipmentRepository')
    private readonly shipmentRepository: ShipmentRepository,
    @Inject('DataSource')
    private readonly dataSource: DataSource
  ) {}

  async execute(input: CreateShipmentDto): Promise<Shipment> {
    await ShipmentValidations.assertResellerExists(
      this.dataSource.manager,
      input.resellerId
    )
    await ShipmentValidations.assertProductsShippable(
      this.dataSource.manager,
      input.productIds
    )

    const shipment = new Shipment(
      crypto.randomUUID(),
      input.resellerId,
      new Date(),
      ShipmentStatus.PENDING,
      input.productIds
    )

    return await this.shipmentRepository.create(shipment)
  }
}
