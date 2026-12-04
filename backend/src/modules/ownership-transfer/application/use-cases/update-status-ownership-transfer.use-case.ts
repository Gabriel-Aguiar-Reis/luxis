import { UpdateOwnershipTransferStatusDto } from '@/modules/ownership-transfer/application/dtos/update-ownership-transfer-status.dto'
import { OwnershipTransfer } from '@/modules/ownership-transfer/domain/entities/ownership-transfer.entity'
import { OwnershipTransferStatus } from '@/modules/ownership-transfer/domain/enums/ownership-transfer-status.enum'
import { OwnershipTransferValidations } from '@/modules/ownership-transfer/application/services/ownership-transfer.validator'
import {
  loadTransferForUpdate,
  saveTransferItems
} from '@/modules/ownership-transfer/application/services/ownership-transfer-decisions'
import { DecideOwnershipTransferItemsUseCase } from '@/modules/ownership-transfer/application/use-cases/decide-ownership-transfer-items.use-case'
import { ItemStatus } from '@/shared/domain/item-decision'
import { UserPayload } from '@/shared/infra/auth/interfaces/user-payload.interface'
import { InventoryStock } from '@/shared/infra/persistence/typeorm/inventory/inventory-stock.helper'
import { Injectable, Inject, BadRequestException } from '@nestjs/common'
import { UUID } from 'crypto'
import { DataSource } from 'typeorm'

/**
 * Ação sobre o registro inteiro (só a administradora chega aqui):
 *  APPROVED  → aceita as peças pendentes;
 *  REJECTED  → recusa as peças em aberto;
 *  CANCELLED → cancela as peças em aberto;
 *  FINISHED  → move as peças aceitas (as recusadas seguem recusadas).
 * O status do registro nunca é gravado à mão: sai das peças.
 */
@Injectable()
export class UpdateStatusOwnershipTransferUseCase {
  constructor(
    @Inject('DataSource')
    private readonly dataSource: DataSource,
    private readonly decideItemsUseCase: DecideOwnershipTransferItemsUseCase
  ) {}

  async execute(
    id: UUID,
    dto: UpdateOwnershipTransferStatusDto,
    user: UserPayload
  ): Promise<OwnershipTransfer> {
    switch (dto.status) {
      case OwnershipTransferStatus.APPROVED:
        return this.decideItemsUseCase.executeForAll(
          id,
          ItemStatus.ACCEPTED,
          user
        )
      case OwnershipTransferStatus.REJECTED:
        return this.decideItemsUseCase.executeForAll(
          id,
          ItemStatus.REJECTED,
          user
        )
      case OwnershipTransferStatus.CANCELLED:
        return this.decideItemsUseCase.executeForAll(
          id,
          ItemStatus.CANCELLED,
          user
        )
      case OwnershipTransferStatus.FINISHED:
        return this.finish(id)
      default:
        throw new BadRequestException(
          'Esta situação é calculada a partir das peças e não pode ser definida diretamente.'
        )
    }
  }

  // Concluir: as peças aceitas saem do estoque da origem e entram no do
  // destino, na mesma transação que marca as peças como feitas.
  private async finish(id: UUID): Promise<OwnershipTransfer> {
    return this.dataSource.transaction(async (manager) => {
      const loaded = await loadTransferForUpdate(manager, id)
      const { row, items } = loaded
      if (items.some((item) => item.status === ItemStatus.PENDING)) {
        throw new BadRequestException(
          'Aceite ou recuse todas as peças antes de concluir a transferência.'
        )
      }
      if (items.some((item) => item.status === ItemStatus.DONE)) {
        throw new BadRequestException('Esta transferência já foi concluída.')
      }
      const accepted = items.filter(
        (item) => item.status === ItemStatus.ACCEPTED
      )
      if (accepted.length === 0) {
        throw new BadRequestException(
          'Não há peças aceitas para concluir a transferência.'
        )
      }
      const productIds = accepted.map((item) => item.productId)

      // trava as peças antes de validar, para evitar venda/devolução simultânea
      const products = await InventoryStock.lockProducts(manager, productIds)
      await OwnershipTransferValidations.assertTransferable(manager, {
        productIds,
        fromResellerId: row.fromResellerId,
        toResellerId: row.toResellerId
      })
      await InventoryStock.removeFromInventory(
        manager,
        row.fromResellerId,
        productIds,
        products
      )
      await InventoryStock.addToInventory(manager, row.toResellerId, productIds)

      const now = new Date()
      return saveTransferItems(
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
