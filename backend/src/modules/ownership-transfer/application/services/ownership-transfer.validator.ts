import { BadRequestException } from '@nestjs/common'
import { UUID } from 'crypto'
import { EntityManager } from 'typeorm'
import { Role } from '@/modules/user/domain/enums/user-role.enum'
import { InventoryStock } from '@/shared/infra/persistence/typeorm/inventory/inventory-stock.helper'
import { UserTypeOrmEntity } from '@/shared/infra/persistence/typeorm/user/user.typeorm.entity'

export class OwnershipTransferValidations {
  /** Origem ≠ destino, ambas revendedoras, peças ASSIGNED no inventário da origem. */
  static async assertTransferable(
    manager: EntityManager,
    params: { productIds: UUID[]; fromResellerId: UUID; toResellerId: UUID }
  ): Promise<void> {
    const { productIds, fromResellerId, toResellerId } = params
    if (fromResellerId === toResellerId) {
      throw new BadRequestException(
        'A revendedora de origem e a de destino não podem ser a mesma.'
      )
    }

    const resellers = await manager.find(UserTypeOrmEntity, {
      where: [{ id: fromResellerId }, { id: toResellerId }]
    })
    const isReseller = (id: UUID) =>
      resellers.some((user) => user.id === id && user.role === Role.RESELLER)
    if (!isReseller(fromResellerId)) {
      throw new BadRequestException('Revendedora de origem não encontrada.')
    }
    if (!isReseller(toResellerId)) {
      throw new BadRequestException('Revendedora de destino não encontrada.')
    }

    await InventoryStock.assertOwnedAndAssigned(
      manager,
      fromResellerId,
      productIds
    )
  }
}
