import {
  OwnershipTransfer,
  TransferItem
} from '@/modules/ownership-transfer/domain/entities/ownership-transfer.entity'
import { ItemStatus } from '@/shared/domain/item-decision'
import { OwnershipTransferTypeOrmEntity } from '@/shared/infra/persistence/typeorm/ownership-transfer/ownership-transfer.typeorm.entity'
import { TransferItemTypeOrmEntity } from '@/shared/infra/persistence/typeorm/ownership-transfer/transfer-item.typeorm.entity'

export class OwnershipTransferMapper {
  static itemToDomain(entity: TransferItemTypeOrmEntity): TransferItem {
    return new TransferItem(
      entity.productId,
      entity.status as ItemStatus,
      entity.reason,
      entity.decidedBy,
      entity.decidedAt
    )
  }

  static toDomain(
    entity: OwnershipTransferTypeOrmEntity,
    items: TransferItemTypeOrmEntity[] = []
  ): OwnershipTransfer {
    return new OwnershipTransfer(
      entity.id,
      items.map(OwnershipTransferMapper.itemToDomain),
      entity.fromResellerId,
      entity.toResellerId,
      entity.transferDate,
      entity.status,
      entity.correctsId ?? null
    )
  }

  /** `product_id` (legado, usado pelos KPIs) recebe a primeira peça. */
  static toTypeOrm(
    transfer: OwnershipTransfer
  ): OwnershipTransferTypeOrmEntity {
    const entity = new OwnershipTransferTypeOrmEntity()
    entity.id = transfer.id
    entity.productId = transfer.items[0].productId
    entity.fromResellerId = transfer.fromResellerId
    entity.toResellerId = transfer.toResellerId
    entity.transferDate = transfer.transferDate
    entity.status = transfer.status
    entity.correctsId = transfer.correctsId
    return entity
  }

  static itemsToTypeOrm(
    transfer: OwnershipTransfer
  ): TransferItemTypeOrmEntity[] {
    return transfer.items.map((item) => {
      const entity = new TransferItemTypeOrmEntity()
      entity.transferId = transfer.id
      entity.productId = item.productId
      entity.status = item.status
      entity.reason = item.reason
      entity.decidedBy = item.decidedBy
      entity.decidedAt = item.decidedAt
      return entity
    })
  }
}
