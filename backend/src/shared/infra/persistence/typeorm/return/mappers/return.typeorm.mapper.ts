import {
  Return,
  ReturnItem
} from '@/modules/return/domain/entities/return.entity'
import { ItemStatus } from '@/shared/domain/item-decision'
import { ReturnItemTypeOrmEntity } from '@/shared/infra/persistence/typeorm/return/return-item.typeorm.entity'
import { ReturnTypeOrmEntity } from '@/shared/infra/persistence/typeorm/return/return.typeorm.entity'

export class ReturnTypeOrmMapper {
  static itemToDomain(raw: ReturnItemTypeOrmEntity): ReturnItem {
    return new ReturnItem(
      raw.productId,
      raw.status as ItemStatus,
      raw.reason,
      raw.decidedBy,
      raw.decidedAt
    )
  }

  static toDomain(
    raw: ReturnTypeOrmEntity,
    items: ReturnItemTypeOrmEntity[] = []
  ): Return {
    return new Return(
      raw.id,
      raw.resellerId,
      items.map(ReturnTypeOrmMapper.itemToDomain),
      raw.status,
      raw.createdAt
    )
  }

  /** `product_ids` (legado, usado pelos KPIs e pela busca) guarda todas as peças. */
  static toPersistence(returnEntity: Return): ReturnTypeOrmEntity {
    const entity = new ReturnTypeOrmEntity()
    entity.id = returnEntity.id
    entity.resellerId = returnEntity.resellerId
    entity.productIds = returnEntity.productIds
    entity.status = returnEntity.status
    entity.createdAt = returnEntity.createdAt
    return entity
  }

  static itemsToPersistence(returnEntity: Return): ReturnItemTypeOrmEntity[] {
    return returnEntity.items.map((item) => {
      const entity = new ReturnItemTypeOrmEntity()
      entity.returnId = returnEntity.id
      entity.productId = item.productId
      entity.status = item.status
      entity.reason = item.reason
      entity.decidedBy = item.decidedBy
      entity.decidedAt = item.decidedAt
      return entity
    })
  }
}
