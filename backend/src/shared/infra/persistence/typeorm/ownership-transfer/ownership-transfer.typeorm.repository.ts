import { Injectable, NotFoundException } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository } from 'typeorm'
import { OwnershipTransfer } from '@/modules/ownership-transfer/domain/entities/ownership-transfer.entity'
import { OwnershipTransferRepository } from '@/modules/ownership-transfer/domain/repositories/ownership-transfer.repository'
import { OwnershipTransferStatus } from '@/modules/ownership-transfer/domain/enums/ownership-transfer-status.enum'
import { UUID } from 'crypto'
import { OwnershipTransferTypeOrmEntity } from '@/shared/infra/persistence/typeorm/ownership-transfer/ownership-transfer.typeorm.entity'
import { OwnershipTransferMapper } from '@/shared/infra/persistence/typeorm/ownership-transfer/mappers/ownership-transfer.mapper'

import { SelectQueryBuilder } from 'typeorm'
import { OwnershipTransferPage } from '@/modules/ownership-transfer/domain/repositories/ownership-transfer.repository'
import {
  OwnershipTransferPageQueryDto,
  OwnershipTransferSortField
} from '@/modules/ownership-transfer/application/dtos/ownership-transfer-page-query.dto'
import { UserTypeOrmEntity } from '@/shared/infra/persistence/typeorm/user/user.typeorm.entity'
import { ProductTypeOrmEntity } from '@/shared/infra/persistence/typeorm/product/product.typeorm.entity'
import { ProductModelTypeOrmEntity } from '@/shared/infra/persistence/typeorm/product-model/product-model.typeorm.entity'
import {
  likeTerm,
  runPage
} from '@/shared/infra/persistence/typeorm/page-helpers'

/** Colunas permitidas na ordenação (lista branca; nunca texto livre). */
const SORT_COLUMNS: Record<OwnershipTransferSortField, string> = {
  transferDate: 's.transferDate',
  status: 's.status',
  fromResellerName: 'fu.name',
  toResellerName: 'tu.name',
  serialNumber: 'p.serialNumber',
  salePrice: 'p.salePrice'
}

@Injectable()
export class OwnershipTransferTypeOrmRepository
  implements OwnershipTransferRepository
{
  constructor(
    @InjectRepository(OwnershipTransferTypeOrmEntity)
    private readonly repository: Repository<OwnershipTransferTypeOrmEntity>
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
        .leftJoin(ProductTypeOrmEntity, 'p', 'p.id = s.productId')
        .leftJoin(ProductModelTypeOrmEntity, 'm', 'm.id = p.modelId')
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
      toDomain: (entities) => entities.map(OwnershipTransferMapper.toDomain)
    })
  }

  private applyFilters(
    qb: SelectQueryBuilder<OwnershipTransferTypeOrmEntity>,
    query: OwnershipTransferPageQueryDto
  ) {
    const search = query.search?.trim()
    if (search)
      qb.andWhere(
        "(p.serialNumber ILIKE :term OR m.name ILIKE :term OR CONCAT(fu.name, ' ', fu.surname) ILIKE :term OR CONCAT(tu.name, ' ', tu.surname) ILIKE :term)",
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

  async findAllByResellerId(resellerId: UUID): Promise<OwnershipTransfer[]> {
    const entities = await this.repository.find({
      where: [{ fromResellerId: resellerId }, { toResellerId: resellerId }]
    })
    return entities.map(OwnershipTransferMapper.toDomain)
  }

  async update(
    ownershipTransfer: OwnershipTransfer
  ): Promise<OwnershipTransfer> {
    const entity = OwnershipTransferMapper.toTypeOrm(ownershipTransfer)
    const updatedEntity = await this.repository.save(entity)
    return OwnershipTransferMapper.toDomain(updatedEntity)
  }

  async create(transfer: OwnershipTransfer): Promise<OwnershipTransfer> {
    const entity = OwnershipTransferMapper.toTypeOrm(transfer)
    const savedEntity = await this.repository.save(entity)
    return OwnershipTransferMapper.toDomain(savedEntity)
  }

  async findById(id: UUID): Promise<OwnershipTransfer | null> {
    const entity = await this.repository.findOne({ where: { id } })
    if (!entity) return null
    return OwnershipTransferMapper.toDomain(entity)
  }

  async findAll(): Promise<OwnershipTransfer[]> {
    const entities = await this.repository.find()
    return entities.map(OwnershipTransferMapper.toDomain)
  }

  async findByProductId(productId: UUID): Promise<OwnershipTransfer[]> {
    const entities = await this.repository.find({ where: { productId } })
    return entities.map(OwnershipTransferMapper.toDomain)
  }

  async findByResellerId(resellerId: UUID): Promise<OwnershipTransfer[]> {
    const entities = await this.repository.find({
      where: [{ fromResellerId: resellerId }, { toResellerId: resellerId }]
    })
    return entities.map(OwnershipTransferMapper.toDomain)
  }

  async updateStatus(
    id: UUID,
    status: OwnershipTransferStatus
  ): Promise<OwnershipTransfer> {
    await this.repository.update(id, { status })
    const updatedEntity = await this.repository.findOne({ where: { id } })
    if (!updatedEntity)
      throw new NotFoundException('Ownership transfer not found')
    return OwnershipTransferMapper.toDomain(updatedEntity)
  }

  async delete(id: UUID): Promise<void> {
    await this.repository.delete(id)
  }
}
