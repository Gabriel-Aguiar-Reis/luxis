import { NotFoundException } from '@nestjs/common'
import { UUID } from 'crypto'
import { EntityManager } from 'typeorm'
import { OwnershipTransfer } from '@/modules/ownership-transfer/domain/entities/ownership-transfer.entity'
import { OwnershipTransferStatus } from '@/modules/ownership-transfer/domain/enums/ownership-transfer-status.enum'
import { DecidableItem } from '@/shared/domain/decide-items'
import {
  ItemStatus,
  RecordStatus,
  deriveRecordStatus
} from '@/shared/domain/item-decision'
import { OwnershipTransferMapper } from '@/shared/infra/persistence/typeorm/ownership-transfer/mappers/ownership-transfer.mapper'
import { OwnershipTransferTypeOrmEntity } from '@/shared/infra/persistence/typeorm/ownership-transfer/ownership-transfer.typeorm.entity'
import { TransferItemTypeOrmEntity } from '@/shared/infra/persistence/typeorm/ownership-transfer/transfer-item.typeorm.entity'

/** Status do registro (calculado) → valor gravado na transferência. */
export function toTransferStatus(
  status: RecordStatus
): OwnershipTransferStatus {
  return status === RecordStatus.DONE
    ? OwnershipTransferStatus.FINISHED
    : (status as unknown as OwnershipTransferStatus)
}

export type LoadedTransfer = {
  row: OwnershipTransferTypeOrmEntity
  items: DecidableItem[]
}

/** Carrega (e trava) o registro com as peças, dentro de uma transação. */
export async function loadTransferForUpdate(
  manager: EntityManager,
  id: UUID
): Promise<LoadedTransfer> {
  const row = await manager.findOne(OwnershipTransferTypeOrmEntity, {
    where: { id },
    lock: { mode: 'pessimistic_write' }
  })
  if (!row) throw new NotFoundException('Transferência não encontrada.')
  const items = await manager.find(TransferItemTypeOrmEntity, {
    where: { transferId: id }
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
export async function saveTransferItems(
  manager: EntityManager,
  loaded: LoadedTransfer,
  items: DecidableItem[]
): Promise<OwnershipTransfer> {
  const { row } = loaded
  await manager.save(
    TransferItemTypeOrmEntity,
    items.map((item) => ({ transferId: row.id, ...item }))
  )
  row.status = toTransferStatus(
    deriveRecordStatus(items.map((item) => item.status))
  )
  await manager.update(
    OwnershipTransferTypeOrmEntity,
    { id: row.id },
    { status: row.status }
  )
  const entities = items.map((item) => {
    const entity = new TransferItemTypeOrmEntity()
    Object.assign(entity, { transferId: row.id, ...item })
    return entity
  })
  return OwnershipTransferMapper.toDomain(row, entities)
}
