import { BadRequestException, Inject, Injectable } from '@nestjs/common'
import { DataSource, In } from 'typeorm'
import { UUID } from 'crypto'
import { ReturnStatus } from '@/modules/return/domain/enums/return-status.enum'
import { Return } from '@/modules/return/domain/entities/return.entity'
import { DecideReturnItemsUseCase } from '@/modules/return/application/use-cases/decide-return-items.use-case'
import {
  loadReturnForUpdate,
  saveReturnItems
} from '@/modules/return/application/services/return-decisions'
import { UserPayload } from '@/shared/infra/auth/interfaces/user-payload.interface'
import { ProductStatus } from '@/modules/product/domain/enums/product-status.enum'
import { ProductTypeOrmEntity } from '@/shared/infra/persistence/typeorm/product/product.typeorm.entity'
import { InventoryStock } from '@/shared/infra/persistence/typeorm/inventory/inventory-stock.helper'
import { ItemStatus } from '@/shared/domain/item-decision'

/**
 * Ação sobre a devolução inteira (só a administradora chega aqui):
 *  APPROVED  → aceita as peças pendentes;
 *  REJECTED  → recusa as peças em aberto;
 *  CANCELLED → cancela as peças em aberto;
 *  RETURNED  → devolve ao estoque as peças aceitas (as recusadas seguem recusadas).
 * O status do registro nunca é gravado à mão: sai das peças.
 */
@Injectable()
export class UpdateReturnStatusUseCase {
  constructor(
    @Inject('DataSource')
    private readonly dataSource: DataSource,
    private readonly decideItemsUseCase: DecideReturnItemsUseCase
  ) {}

  async execute(
    id: UUID,
    status: ReturnStatus,
    user: UserPayload
  ): Promise<Return> {
    switch (status) {
      case ReturnStatus.APPROVED:
        return this.decideItemsUseCase.executeForAll(
          id,
          ItemStatus.ACCEPTED,
          user
        )
      case ReturnStatus.REJECTED:
        return this.decideItemsUseCase.executeForAll(
          id,
          ItemStatus.REJECTED,
          user
        )
      case ReturnStatus.CANCELLED:
        return this.decideItemsUseCase.executeForAll(
          id,
          ItemStatus.CANCELLED,
          user
        )
      case ReturnStatus.RETURNED:
        return this.finish(id)
      default:
        throw new BadRequestException(
          'Esta situação é calculada a partir das peças e não pode ser definida diretamente.'
        )
    }
  }

  // Concluir: as peças aceitas voltam ao estoque central e saem do inventário
  // da revendedora, na mesma transação que marca as peças como feitas.
  private async finish(id: UUID): Promise<Return> {
    return this.dataSource.transaction(async (manager) => {
      const loaded = await loadReturnForUpdate(manager, id)
      const { row, items } = loaded
      if (items.some((item) => item.status === ItemStatus.PENDING)) {
        throw new BadRequestException(
          'Aceite ou recuse todas as peças antes de concluir a devolução.'
        )
      }
      if (items.some((item) => item.status === ItemStatus.DONE)) {
        throw new BadRequestException('Esta devolução já foi concluída.')
      }
      const accepted = items.filter(
        (item) => item.status === ItemStatus.ACCEPTED
      )
      if (accepted.length === 0) {
        throw new BadRequestException(
          'Não há peças aceitas para concluir a devolução.'
        )
      }
      const productIds = accepted.map((item) => item.productId)

      const products = await InventoryStock.assertOwnedAndAssigned(
        manager,
        row.resellerId,
        productIds,
        { lock: true }
      )
      await manager.update(
        ProductTypeOrmEntity,
        { id: In(productIds) },
        { status: ProductStatus.IN_STOCK }
      )
      await InventoryStock.removeFromInventory(
        manager,
        row.resellerId,
        productIds,
        products
      )

      const now = new Date()
      return saveReturnItems(
        manager,
        loaded,
        items.map((item) =>
          item.status === ItemStatus.ACCEPTED
            ? { ...item, status: ItemStatus.DONE, decidedAt: now }
            : item
        )
      )
    })
  }
}
