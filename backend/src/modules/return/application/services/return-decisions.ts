import { NotFoundException } from '@nestjs/common'
import { UUID } from 'crypto'
import { EntityManager } from 'typeorm'
import { Return } from '@/modules/return/domain/entities/return.entity'
import { ReturnStatus } from '@/modules/return/domain/enums/return-status.enum'
import { DecidableItem } from '@/shared/domain/decide-items'
import {
  ItemStatus,
  RecordStatus,
  deriveRecordStatus
} from '@/shared/domain/item-decision'
import { ReturnTypeOrmMapper } from '@/shared/infra/persistence/typeorm/return/mappers/return.typeorm.mapper'
import { ReturnItemTypeOrmEntity } from '@/shared/infra/persistence/typeorm/return/return-item.typeorm.entity'
import { ReturnTypeOrmEntity } from '@/shared/infra/persistence/typeorm/return/return.typeorm.entity'

/** Status do registro (calculado) → valor gravado na devolução. */
export function toReturnStatus(status: RecordStatus): ReturnStatus {
  return status === RecordStatus.DONE
    ? ReturnStatus.RETURNED
    : (status as unknown as ReturnStatus)
}

export type LoadedReturn = {
  row: ReturnTypeOrmEntity
  items: DecidableItem[]
}

/** Carrega (e trava) o registro com as peças, dentro de uma transação. */
export async function loadReturnForUpdate(
  manager: EntityManager,
  id: UUID
): Promise<LoadedReturn> {
  const row = await manager.findOne(ReturnTypeOrmEntity, {
    where: { id },
    lock: { mode: 'pessimistic_write' }
  })
  if (!row) throw new NotFoundException('Devolução não encontrada.')
  const items = await manager.find(ReturnItemTypeOrmEntity, {
    where: { returnId: id }
  })
  return {
    row,
    items: items.map((item) => ({
      productId: item.productId,
      status: item.status as ItemStatus,
      reason: item.reason,
      decidedBy: item.decidedBy,
      decidedAt: item.decidedAt
    }))
  }
}

/** Grava as peças e recalcula o status do registro a partir delas. */
export async function saveReturnItems(
  manager: EntityManager,
  loaded: LoadedReturn,
  items: DecidableItem[]
): Promise<Return> {
  const { row } = loaded
  await manager.save(
    ReturnItemTypeOrmEntity,
    items.map((item) => ({ returnId: row.id, ...item }))
  )
  row.status = toReturnStatus(
    deriveRecordStatus(items.map((item) => item.status))
  )
  await manager.update(
    ReturnTypeOrmEntity,
    { id: row.id },
    { status: row.status }
  )
  const entities = items.map((item) => {
    const entity = new ReturnItemTypeOrmEntity()
    Object.assign(entity, { returnId: row.id, ...item })
    return entity
  })
  return ReturnTypeOrmMapper.toDomain(row, entities)
}
