import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException
} from '@nestjs/common'
import { DataSource } from 'typeorm'
import { ReturnRepository } from '@/modules/return/domain/repositories/return.repository'
import { UUID } from 'crypto'
import { UpdateReturnDto } from '@/modules/return/application/dtos/update-return-dto'
import { Return } from '@/modules/return/domain/entities/return.entity'
import { ReturnStatus } from '@/modules/return/domain/enums/return-status.enum'
import { InventoryStock } from '@/shared/infra/persistence/typeorm/inventory/inventory-stock.helper'

@Injectable()
export class UpdateReturnUseCase {
  constructor(
    @Inject('ReturnRepository')
    private readonly returnRepository: ReturnRepository,
    @Inject('DataSource')
    private readonly dataSource: DataSource
  ) {}

  async execute(id: UUID, input: UpdateReturnDto) {
    let returnEntity = await this.returnRepository.findById(id)
    if (!returnEntity) {
      throw new NotFoundException('Devolução não encontrada.')
    }

    if (returnEntity.status !== ReturnStatus.PENDING) {
      throw new BadRequestException(
        'Apenas devoluções pendentes podem ser editadas.'
      )
    }

    const resellerId = input.resellerId ?? returnEntity.resellerId
    const items = input.items ?? returnEntity.productIds

    await InventoryStock.assertOwnedAndAssigned(
      this.dataSource.manager,
      resellerId,
      items
    )

    returnEntity = new Return(
      returnEntity.id,
      resellerId,
      items,
      returnEntity.status,
      returnEntity.createdAt
    )

    return await this.returnRepository.update(returnEntity)
  }
}
