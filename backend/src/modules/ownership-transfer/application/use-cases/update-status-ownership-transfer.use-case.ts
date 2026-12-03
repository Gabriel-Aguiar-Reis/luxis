import { UpdateOwnershipTransferStatusDto } from '@/modules/ownership-transfer/application/dtos/update-ownership-transfer-status.dto'
import { OwnershipTransfer } from '@/modules/ownership-transfer/domain/entities/ownership-transfer.entity'
import { OwnershipTransferStatus } from '@/modules/ownership-transfer/domain/enums/ownership-transfer-status.enum'
import { OwnershipTransferRepository } from '@/modules/ownership-transfer/domain/repositories/ownership-transfer.repository'
import { OwnershipTransferStatusManager } from '@/modules/ownership-transfer/domain/services/ownership-transfer-status-manager.service'
import { OwnershipTransferValidations } from '@/modules/ownership-transfer/application/services/ownership-transfer.validator'
import { UserPayload } from '@/shared/infra/auth/interfaces/user-payload.interface'
import { InventoryStock } from '@/shared/infra/persistence/typeorm/inventory/inventory-stock.helper'
import { OwnershipTransferTypeOrmEntity } from '@/shared/infra/persistence/typeorm/ownership-transfer/ownership-transfer.typeorm.entity'
import { OwnershipTransferMapper } from '@/shared/infra/persistence/typeorm/ownership-transfer/mappers/ownership-transfer.mapper'
import {
  Injectable,
  Inject,
  NotFoundException,
  BadRequestException
} from '@nestjs/common'
import { UUID } from 'crypto'
import { DataSource } from 'typeorm'

@Injectable()
export class UpdateStatusOwnershipTransferUseCase {
  constructor(
    @Inject('OwnershipTransferRepository')
    private readonly ownershipTransferRepository: OwnershipTransferRepository,
    @Inject('DataSource')
    private readonly dataSource: DataSource
  ) {}

  // O usuário é mantido na assinatura para auditoria/compatibilidade.
  async execute(
    id: UUID,
    dto: UpdateOwnershipTransferStatusDto,
    _user?: UserPayload
  ): Promise<OwnershipTransfer> {
    if (dto.status !== OwnershipTransferStatus.FINISHED) {
      const ownershipTransfer =
        await this.ownershipTransferRepository.findById(id)
      if (!ownershipTransfer) {
        throw new NotFoundException('Transferência não encontrada.')
      }
      if (
        !OwnershipTransferStatusManager.canTransition(
          ownershipTransfer.status,
          dto.status
        )
      ) {
        throw new BadRequestException(
          'Esta transferência não pode mudar para a situação escolhida.'
        )
      }
      return await this.ownershipTransferRepository.updateStatus(id, dto.status)
    }

    // FINISHED: a peça sai do inventário da origem e entra no do destino,
    // na mesma transação.
    return await this.dataSource.transaction(async (manager) => {
      const row = await manager.findOne(OwnershipTransferTypeOrmEntity, {
        where: { id },
        lock: { mode: 'pessimistic_write' }
      })
      if (!row) {
        throw new NotFoundException('Transferência não encontrada.')
      }
      if (
        !OwnershipTransferStatusManager.canTransition(row.status, dto.status)
      ) {
        throw new BadRequestException(
          'Esta transferência não pode mudar para a situação escolhida.'
        )
      }

      // trava a peça antes de validar, para evitar venda/devolução simultânea
      const products = await InventoryStock.lockProducts(manager, [
        row.productId
      ])
      await OwnershipTransferValidations.assertTransferable(manager, {
        productId: row.productId,
        fromResellerId: row.fromResellerId,
        toResellerId: row.toResellerId
      })

      await InventoryStock.removeFromInventory(
        manager,
        row.fromResellerId,
        [row.productId],
        products
      )
      await InventoryStock.addToInventory(manager, row.toResellerId, [
        row.productId
      ])

      row.status = dto.status
      await manager.update(
        OwnershipTransferTypeOrmEntity,
        { id },
        { status: dto.status }
      )
      return OwnershipTransferMapper.toDomain(row)
    })
  }
}
