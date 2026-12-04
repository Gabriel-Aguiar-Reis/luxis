import { Injectable, NotFoundException } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository } from 'typeorm'
import { Return } from '@/modules/return/domain/entities/return.entity'
import { ReturnRepository } from '@/modules/return/domain/repositories/return.repository'
import { ReturnTypeOrmEntity } from '@/shared/infra/persistence/typeorm/return/return.typeorm.entity'
import { ReturnTypeOrmMapper } from '@/shared/infra/persistence/typeorm/return/mappers/return.typeorm.mapper'
import { UUID } from 'crypto'
import { ReturnStatus } from '@/modules/return/domain/enums/return-status.enum'

import { SelectQueryBuilder } from 'typeorm'
import { ReturnPage } from '@/modules/return/domain/repositories/return.repository'
import {
  ReturnPageQueryDto,
  ReturnSortField
} from '@/modules/return/application/dtos/return-page-query.dto'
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
    private readonly repository: Repository<ReturnTypeOrmEntity>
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
      toDomain: (entities) => entities.map(ReturnTypeOrmMapper.toDomain)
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

  async findByResellerId(resellerId: UUID): Promise<Return[]> {
    const returns = await this.repository.find({ where: { resellerId } })
    return returns.map(ReturnTypeOrmMapper.toDomain)
  }

  async updateStatus(id: UUID, status: ReturnStatus): Promise<Return> {
    const raw = await this.repository.findOne({ where: { id } })
    if (!raw) throw new NotFoundException('Return not found')
    raw.status = status
    await this.repository.save(raw)
    return ReturnTypeOrmMapper.toDomain(raw)
  }

  async create(returnEntity: Return): Promise<Return> {
    const raw = ReturnTypeOrmMapper.toPersistence(returnEntity)
    await this.repository.save(raw)
    return ReturnTypeOrmMapper.toDomain(raw)
  }

  async findAll(): Promise<Return[]> {
    const returns = await this.repository.find()
    return returns.map(ReturnTypeOrmMapper.toDomain)
  }

  async findById(id: UUID): Promise<Return | null> {
    const returnEntity = await this.repository.findOne({ where: { id } })
    if (!returnEntity) return null
    return ReturnTypeOrmMapper.toDomain(returnEntity)
  }

  async update(returnEntity: Return): Promise<Return> {
    const raw = ReturnTypeOrmMapper.toPersistence(returnEntity)
    await this.repository.save(raw)
    return ReturnTypeOrmMapper.toDomain(raw)
  }

  async delete(id: UUID): Promise<void> {
    await this.repository.delete(id)
  }
}
