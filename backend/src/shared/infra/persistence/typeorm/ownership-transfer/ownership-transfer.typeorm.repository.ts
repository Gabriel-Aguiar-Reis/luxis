import { Injectable } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { In, Repository } from 'typeorm'
import { OwnershipTransfer } from '@/modules/ownership-transfer/domain/entities/ownership-transfer.entity'
import { OwnershipTransferRepository } from '@/modules/ownership-transfer/domain/repositories/ownership-transfer.repository'
import { UUID } from 'crypto'
import { OwnershipTransferTypeOrmEntity } from '@/shared/infra/persistence/typeorm/ownership-transfer/ownership-transfer.typeorm.entity'
import { OwnershipTransferMapper } from '@/shared/infra/persistence/typeorm/ownership-transfer/mappers/ownership-transfer.mapper'

import { SelectQueryBuilder } from 'typeorm'
import { OwnershipTransferPage } from '@/modules/ownership-transfer/domain/repositories/ownership-transfer.repository'
import {
  OwnershipTransferPageQueryDto,
  OwnershipTransferSortField
} from '@/modules/ownership-transfer/application/dtos/ownership-transfer-page-query.dto'
import { TransferItemTypeOrmEntity } from '@/shared/infra/persistence/typeorm/ownership-transfer/transfer-item.typeorm.entity'
import { UserTypeOrmEntity } from '@/shared/infra/persistence/typeorm/user/user.typeorm.entity'
import {
  likeTerm,
  runPage
} from '@/shared/infra/persistence/typeorm/page-helpers'

/** Colunas permitidas na ordenação (lista branca; nunca texto livre). */
const SORT_COLUMNS: Record<OwnershipTransferSortField, string> = {
  transferDate: 's.transferDate',
  status: 's.status',
  fromResellerName: 'fu.name',
  toResellerName: 'tu.name'
}

@Injectable()
export class OwnershipTransferTypeOrmRepository
  implements OwnershipTransferRepository
{
  constructor(
    @InjectRepository(OwnershipTransferTypeOrmEntity)
    private readonly repository: Repository<OwnershipTransferTypeOrmEntity>,
    @InjectRepository(TransferItemTypeOrmEntity)
    private readonly itemRepository: Repository<TransferItemTypeOrmEntity>
  ) {}

  async findPage(
    query: OwnershipTransferPageQueryDto,
    scopeResellerId?: UUID
  ): Promise<OwnershipTransferPage> {
    const base = () => {
      const qb = this.repository
        .createQueryBuilder('s')
        .leftJoin(UserTypeOrmEntity, 'fu', 'fu.id = s.fromResellerId')
        .leftJoin(UserTypeOrmEntity, 'tu', 'tu.id = s.toResellerId')
      if (scopeResellerId)
        qb.andWhere('(s.fromResellerId = :scope OR s.toResellerId = :scope)', {
          scope: scopeResellerId
        })
      return this.applyFilters(qb, query)
    }
    return runPage({
      base,
      alias: 's',
      sortColumns: SORT_COLUMNS,
      defaultSort: ['transferDate', 'DESC'],
      query,
      toDomain: (entities) => this.withItems(entities)
    })
  }

  private applyFilters(
    qb: SelectQueryBuilder<OwnershipTransferTypeOrmEntity>,
    query: OwnershipTransferPageQueryDto
  ) {
    const search = query.search?.trim()
    if (search)
      qb.andWhere(
        `(EXISTS (SELECT 1 FROM transfer_items ti
            JOIN products p ON p.id = ti.product_id
            LEFT JOIN product_models m ON m.id = p.model_id
            WHERE ti.transfer_id = s.id
              AND (p.serial_number ILIKE :term OR m.name ILIKE :term))
          OR CONCAT(fu.name, ' ', fu.surname) ILIKE :term
          OR CONCAT(tu.name, ' ', tu.surname) ILIKE :term)`,
        { term: likeTerm(search) }
      )
    if (query.fromResellerId?.length)
      qb.andWhere('s.fromResellerId IN (:...fromResellerIds)', {
        fromResellerIds: query.fromResellerId
      })
    if (query.toResellerId?.length)
      qb.andWhere('s.toResellerId IN (:...toResellerIds)', {
        toResellerIds: query.toResellerId
      })
    if (query.transferredFrom)
      qb.andWhere('s.transferDate >= :dateFrom', {
        dateFrom: query.transferredFrom
      })
    if (query.transferredTo)
      qb.andWhere('s.transferDate <= :dateTo', { dateTo: query.transferredTo })
    return qb
  }

  /** Anexa as peças (uma consulta só) aos registros carregados. */
  private async withItems(
    entities: OwnershipTransferTypeOrmEntity[]
  ): Promise<OwnershipTransfer[]> {
    if (entities.length === 0) return []
    const items = await this.itemRepository.find({
      where: { transferId: In(entities.map((entity) => entity.id)) },
      order: { productId: 'ASC' }
    })
    return entities.map((entity) =>
      OwnershipTransferMapper.toDomain(
        entity,
        items.filter((item) => item.transferId === entity.id)
      )
    )
  }

  async findAllByResellerId(resellerId: UUID): Promise<OwnershipTransfer[]> {
    return this.findByResellerId(resellerId)
  }

  async create(transfer: OwnershipTransfer): Promise<OwnershipTransfer> {
    await this.repository.manager.transaction(async (manager) => {
      await manager.save(OwnershipTransferMapper.toTypeOrm(transfer))
      await manager.save(OwnershipTransferMapper.itemsToTypeOrm(transfer))
    })
    return transfer
  }

  async findById(id: UUID): Promise<OwnershipTransfer | null> {
    const entity = await this.repository.findOne({ where: { id } })
    if (!entity) return null
    return (await this.withItems([entity]))[0]
  }

  async findAll(): Promise<OwnershipTransfer[]> {
    return this.withItems(await this.repository.find())
  }

  async findByProductId(productId: UUID): Promise<OwnershipTransfer[]> {
    const rows = await this.itemRepository.find({ where: { productId } })
    if (rows.length === 0) return []
    return this.withItems(
      await this.repository.find({
        where: { id: In(rows.map((row) => row.transferId)) }
      })
    )
  }

  async findByResellerId(resellerId: UUID): Promise<OwnershipTransfer[]> {
    return this.withItems(
      await this.repository.find({
        where: [{ fromResellerId: resellerId }, { toResellerId: resellerId }]
      })
    )
  }

  async findCorrections(
    ids: UUID[]
  ): Promise<{ id: UUID; correctsId: UUID }[]> {
    if (ids.length === 0) return []
    const rows = await this.repository.find({
      where: { correctsId: In(ids) },
      select: { id: true, correctsId: true }
    })
    return rows.map((row) => ({ id: row.id, correctsId: row.correctsId! }))
  }

  async delete(id: UUID): Promise<void> {
    await this.repository.delete(id)
  }
}
