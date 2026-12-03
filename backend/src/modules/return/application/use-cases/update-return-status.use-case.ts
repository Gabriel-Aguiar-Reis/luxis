import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException
} from '@nestjs/common'
import { DataSource, In } from 'typeorm'
import { ReturnRepository } from '@/modules/return/domain/repositories/return.repository'
import { UUID } from 'crypto'
import { ReturnStatus } from '@/modules/return/domain/enums/return-status.enum'
import { Return } from '@/modules/return/domain/entities/return.entity'
import { ReturnStatusManager } from '@/modules/return/domain/services/return-status-manager.service'
import { UserPayload } from '@/shared/infra/auth/interfaces/user-payload.interface'
import { ProductStatus } from '@/modules/product/domain/enums/product-status.enum'
import { ReturnTypeOrmEntity } from '@/shared/infra/persistence/typeorm/return/return.typeorm.entity'
import { ReturnTypeOrmMapper } from '@/shared/infra/persistence/typeorm/return/mappers/return.typeorm.mapper'
import { ProductTypeOrmEntity } from '@/shared/infra/persistence/typeorm/product/product.typeorm.entity'
import { InventoryStock } from '@/shared/infra/persistence/typeorm/inventory/inventory-stock.helper'

@Injectable()
export class UpdateReturnStatusUseCase {
  constructor(
    @Inject('ReturnRepository')
    private readonly returnRepository: ReturnRepository,
    @Inject('DataSource')
    private readonly dataSource: DataSource
  ) {}

  // O usuário é mantido na assinatura para auditoria/compatibilidade.
  async execute(
    id: UUID,
    status: ReturnStatus,
    _user?: UserPayload
  ): Promise<Return> {
    if (status !== ReturnStatus.RETURNED) {
      const returnEntity = await this.returnRepository.findById(id)
      if (!returnEntity) {
        throw new NotFoundException('Devolução não encontrada.')
      }
      if (!ReturnStatusManager.canTransition(returnEntity.status, status)) {
        throw new BadRequestException(
          'Esta devolução não pode mudar para a situação escolhida.'
        )
      }
      return await this.returnRepository.updateStatus(id, status)
    }

    // RETURNED: peças voltam ao estoque central e saem do inventário da
    // revendedora, tudo na mesma transação.
    return await this.dataSource.transaction(async (manager) => {
      const returnRow = await manager.findOne(ReturnTypeOrmEntity, {
        where: { id },
        lock: { mode: 'pessimistic_write' }
      })
      if (!returnRow) {
        throw new NotFoundException('Devolução não encontrada.')
      }
      if (!ReturnStatusManager.canTransition(returnRow.status, status)) {
        throw new BadRequestException(
          'Esta devolução não pode mudar para a situação escolhida.'
        )
      }

      const products = await InventoryStock.assertOwnedAndAssigned(
        manager,
        returnRow.resellerId,
        returnRow.productIds,
        { lock: true }
      )

      await manager.update(
        ProductTypeOrmEntity,
        { id: In(returnRow.productIds) },
        { status: ProductStatus.IN_STOCK }
      )
      await InventoryStock.removeFromInventory(
        manager,
        returnRow.resellerId,
        returnRow.productIds,
        products
      )

      returnRow.status = ReturnStatus.RETURNED
      await manager.update(ReturnTypeOrmEntity, { id }, { status })
      return ReturnTypeOrmMapper.toDomain(returnRow)
    })
  }
}
