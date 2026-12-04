import { FindOperator } from 'typeorm'
import { InventoryProductTypeOrmEntity } from '@/shared/infra/persistence/typeorm/inventory/inventory-product.typeorm.entity'
import { InventoryTypeOrmEntity } from '@/shared/infra/persistence/typeorm/inventory/inventory.typeorm.entity'
import { OwnershipTransferTypeOrmEntity } from '@/shared/infra/persistence/typeorm/ownership-transfer/ownership-transfer.typeorm.entity'
import { TransferItemTypeOrmEntity } from '@/shared/infra/persistence/typeorm/ownership-transfer/transfer-item.typeorm.entity'
import { ReturnItemTypeOrmEntity } from '@/shared/infra/persistence/typeorm/return/return-item.typeorm.entity'
import { ProductTypeOrmEntity } from '@/shared/infra/persistence/typeorm/product/product.typeorm.entity'
import { ReturnTypeOrmEntity } from '@/shared/infra/persistence/typeorm/return/return.typeorm.entity'
import { SaleProductTypeOrmEntity } from '@/shared/infra/persistence/typeorm/sale/sale-product.typeorm.entity'
import { SaleTypeOrmEntity } from '@/shared/infra/persistence/typeorm/sale/sale.typeorm.entity'
import { ShipmentTypeOrmEntity } from '@/shared/infra/persistence/typeorm/shipment/shipment.typeorm.entity'
import { UserTypeOrmEntity } from '@/shared/infra/persistence/typeorm/user/user.typeorm.entity'

type Row = Record<string, any>
type EntityClass = new (...args: any[]) => any

const PRIMARY_KEYS = new Map<EntityClass, string[]>([
  [ProductTypeOrmEntity, ['id']],
  [InventoryTypeOrmEntity, ['resellerId']],
  [InventoryProductTypeOrmEntity, ['resellerId', 'productId']],
  [SaleTypeOrmEntity, ['id']],
  [SaleProductTypeOrmEntity, ['saleId', 'productId']],
  [ReturnTypeOrmEntity, ['id']],
  [ReturnItemTypeOrmEntity, ['returnId', 'productId']],
  [ShipmentTypeOrmEntity, ['id']],
  [OwnershipTransferTypeOrmEntity, ['id']],
  [TransferItemTypeOrmEntity, ['transferId', 'productId']],
  [UserTypeOrmEntity, ['id']]
])

function matches(row: Row, where?: Row | Row[]): boolean {
  if (!where) return true
  if (Array.isArray(where)) return where.some((clause) => matches(row, clause))
  return Object.entries(where).every(([key, expected]) => {
    if (expected instanceof FindOperator) {
      const values = expected.value as unknown[]
      return values.includes(row[key])
    }
    return row[key] === expected
  })
}

/**
 * EntityManager em memória com o subconjunto usado pelos casos de uso
 * (find/findOne/save/update/delete). `lock` é ignorado. A transação do
 * FakeDataSource restaura o estado se o callback lançar erro, o que permite
 * testar atomicidade.
 */
export class FakeEntityManager {
  private tables = new Map<EntityClass, Row[]>()

  seed(entity: EntityClass, rows: Row[]): this {
    this.tables.set(entity, [...(this.tables.get(entity) ?? []), ...rows])
    return this
  }

  rows(entity: EntityClass): Row[] {
    return this.tables.get(entity) ?? []
  }

  snapshot(): Map<EntityClass, Row[]> {
    return new Map(
      [...this.tables.entries()].map(([key, rows]) => [
        key,
        rows.map((row) => ({ ...row }))
      ])
    )
  }

  restore(snapshot: Map<EntityClass, Row[]>) {
    this.tables = snapshot
  }

  async find(entity: EntityClass, options?: { where?: Row | Row[] }) {
    return this.rows(entity).filter((row) => matches(row, options?.where))
  }

  async findOne(entity: EntityClass, options?: { where?: Row | Row[] }) {
    return this.rows(entity).find((row) => matches(row, options?.where)) ?? null
  }

  async save(entity: EntityClass, data: Row | Row[]) {
    const keys = PRIMARY_KEYS.get(entity) ?? ['id']
    const list = this.tables.get(entity) ?? []
    for (const item of Array.isArray(data) ? data : [data]) {
      const existing = list.find((row) =>
        keys.every((key) => row[key] === item[key])
      )
      if (existing) Object.assign(existing, item)
      else list.push({ ...item })
    }
    this.tables.set(entity, list)
    return data
  }

  async update(entity: EntityClass, criteria: Row, partial: Row) {
    for (const row of this.rows(entity)) {
      if (matches(row, criteria)) Object.assign(row, partial)
    }
  }

  async delete(entity: EntityClass, criteria: Row) {
    this.tables.set(
      entity,
      this.rows(entity).filter((row) => !matches(row, criteria))
    )
  }
}

export class FakeDataSource {
  constructor(public readonly manager: FakeEntityManager) {}

  async transaction<T>(
    callback: (manager: FakeEntityManager) => Promise<T>
  ): Promise<T> {
    const before = this.manager.snapshot()
    try {
      return await callback(this.manager)
    } catch (error) {
      this.manager.restore(before)
      throw error
    }
  }
}
