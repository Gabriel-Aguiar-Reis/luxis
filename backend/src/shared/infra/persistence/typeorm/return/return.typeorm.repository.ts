import { Injectable } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { In, Repository } from 'typeorm'
import { Return } from '@/modules/return/domain/entities/return.entity'
import { ReturnRepository } from '@/modules/return/domain/repositories/return.repository'
import { ReturnTypeOrmEntity } from '@/shared/infra/persistence/typeorm/return/return.typeorm.entity'
import { ReturnTypeOrmMapper } from '@/shared/infra/persistence/typeorm/return/mappers/return.typeorm.mapper'
import { UUID } from 'crypto'

import { SelectQueryBuilder } from 'typeorm'
import { ReturnPage } from '@/modules/return/domain/repositories/return.repository'
import {
  ReturnPageQueryDto,
  ReturnSortField
} from '@/modules/return/application/dtos/return-page-query.dto'
import { ReturnItemTypeOrmEntity } from '@/shared/infra/persistence/typeorm/return/return-item.typeorm.entity'
import { UserTypeOrmEntity } from '@/shared/infra/persistence/typeorm/user/user.typeorm.entity'
import {
  likeTerm,
  runPage
} from '@/shared/infra/persistence/typeorm/page-helpers'

/** Colunas permitidas na ordenação (lista branca; nunca texto livre). */
const SORT_COLUMNS: Record<ReturnSortField, string> = {
  createdAt: 's.createdAt',
  status: 's.status',
  resellerName: 'u.name',
  itemCount: 'cardinality(s.productIds)'
}

@Injectable()
export class ReturnTypeOrmRepository implements ReturnRepository {
  constructor(
    @InjectRepository(ReturnTypeOrmEntity)
    private readonly repository: Repository<ReturnTypeOrmEntity>,
    @InjectRepository(ReturnItemTypeOrmEntity)
    private readonly itemRepository: Repository<ReturnItemTypeOrmEntity>
  ) {}

  async findPage(
    query: ReturnPageQueryDto,
    scopeResellerId?: UUID
  ): Promise<ReturnPage> {
    const base = () => {
      const qb = this.repository
        .createQueryBuilder('s')
        .leftJoin(UserTypeOrmEntity, 'u', 'u.id = s.resellerId')
      if (scopeResellerId)
        qb.andWhere('s.resellerId = :scope', { scope: scopeResellerId })
      return this.applyFilters(qb, query)
    }
    return runPage({
      base,
      alias: 's',
      sortColumns: SORT_COLUMNS,
      defaultSort: ['createdAt', 'DESC'],
      query,
      toDomain: (entities) => this.withItems(entities)
    })
  }

  private applyFilters(
    qb: SelectQueryBuilder<ReturnTypeOrmEntity>,
    query: ReturnPageQueryDto
  ) {
    const search = query.search?.trim()
    if (search)
      qb.andWhere(
        `(CONCAT(u.name, ' ', u.surname) ILIKE :term OR EXISTS (
          SELECT 1 FROM products pr
          LEFT JOIN product_models pm ON pm.id = pr.model_id
          WHERE pr.id = ANY(s.product_ids)
            AND (pr.serial_number ILIKE :term OR pm.name ILIKE :term)))`,
        {
          term: likeTerm(search)
        }
      )
    if (query.resellerId?.length)
      qb.andWhere('s.resellerId IN (:...resellerIds)', {
        resellerIds: query.resellerId
      })
    if (query.createdFrom)
      qb.andWhere('s.createdAt >= :dateFrom', { dateFrom: query.createdFrom })
    if (query.createdTo)
      qb.andWhere('s.createdAt <= :dateTo', { dateTo: query.createdTo })
    return qb
  }

  /** Anexa as peças (uma consulta só) aos registros carregados. */
  private async withItems(entities: ReturnTypeOrmEntity[]): Promise<Return[]> {
    if (entities.length === 0) return []
    const items = await this.itemRepository.find({
      where: { returnId: In(entities.map((entity) => entity.id)) },
      order: { productId: 'ASC' }
    })
    return entities.map((entity) =>
      ReturnTypeOrmMapper.toDomain(
        entity,
        items.filter((item) => item.returnId === entity.id)
      )
    )
  }

  async findByResellerId(resellerId: UUID): Promise<Return[]> {
    return this.withItems(await this.repository.find({ where: { resellerId } }))
  }

  async create(returnEntity: Return): Promise<Return> {
    await this.repository.manager.transaction(async (manager) => {
      await manager.save(ReturnTypeOrmMapper.toPersistence(returnEntity))
      await manager.save(ReturnTypeOrmMapper.itemsToPersistence(returnEntity))
    })
    return returnEntity
  }

  async findAll(): Promise<Return[]> {
    return this.withItems(await this.repository.find())
  }

  async findById(id: UUID): Promise<Return | null> {
    const entity = await this.repository.findOne({ where: { id } })
    if (!entity) return null
    return (await this.withItems([entity]))[0]
  }

  async delete(id: UUID): Promise<void> {
    await this.repository.delete(id)
  }
}
