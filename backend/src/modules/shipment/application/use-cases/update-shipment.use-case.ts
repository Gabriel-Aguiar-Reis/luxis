import { Shipment } from '@/modules/shipment/domain/entities/shipment.entity'
import { ShipmentStatus } from '@/modules/shipment/domain/enums/shipment-status.enum'
import { ShipmentRepository } from '@/modules/shipment/domain/repositories/shipment.repository'
import { UpdateShipmentDto } from '@/modules/shipment/application/dtos/update-shipment-dto'
import { ShipmentValidations } from '@/modules/shipment/application/services/shipment-products.validator'
import {
  Injectable,
  Inject,
  NotFoundException,
  BadRequestException
} from '@nestjs/common'
import { UUID } from 'crypto'
import { DataSource } from 'typeorm'

@Injectable()
export class UpdateShipmentUseCase {
  constructor(
    @Inject('ShipmentRepository')
    private readonly shipmentRepository: ShipmentRepository,
    @Inject('DataSource')
    private readonly dataSource: DataSource
  ) {}

  async execute(id: UUID, input: UpdateShipmentDto): Promise<Shipment | null> {
    let shipment = await this.shipmentRepository.findById(id)
    if (!shipment) {
      throw new NotFoundException('Romaneio não encontrado.')
    }
    if (shipment.status !== ShipmentStatus.PENDING) {
      throw new BadRequestException(
        'Apenas romaneios pendentes podem ser editados.'
      )
    }

    const resellerId = input.resellerId ?? shipment.resellerId
    const productIds = input.productIds ?? shipment.productIds

    if (input.resellerId) {
      await ShipmentValidations.assertResellerExists(
        this.dataSource.manager,
        resellerId
      )
    }
    await ShipmentValidations.assertProductsShippable(
      this.dataSource.manager,
      productIds,
      shipment.id
    )

    shipment = new Shipment(
      id,
      resellerId,
      shipment.createdAt,
      shipment.status,
      productIds
    )
    return this.shipmentRepository.update(shipment)
  }
}
