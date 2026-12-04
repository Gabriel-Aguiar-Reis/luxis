import { Injectable, NotFoundException } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository } from 'typeorm'
import { Shipment } from '@/modules/shipment/domain/entities/shipment.entity'
import { ShipmentRepository } from '@/modules/shipment/domain/repositories/shipment.repository'
import { ShipmentTypeOrmEntity } from '@/shared/infra/persistence/typeorm/shipment/shipment.typeorm.entity'
import { ShipmentMapper } from '@/shared/infra/persistence/typeorm/shipment/mappers/shipment.mapper'
import { ShipmentStatus } from '@/modules/shipment/domain/enums/shipment-status.enum'
import { UUID } from 'crypto'

import { SelectQueryBuilder } from 'typeorm'
import { ShipmentPage } from '@/modules/shipment/domain/repositories/shipment.repository'
import {
  ShipmentPageQueryDto,
  ShipmentSortField
} from '@/modules/shipment/application/dtos/shipment-page-query.dto'
import { UserTypeOrmEntity } from '@/shared/infra/persistence/typeorm/user/user.typeorm.entity'
import {
  likeTerm,
  runPage
} from '@/shared/infra/persistence/typeorm/page-helpers'

/** Colunas permitidas na ordenação (lista branca; nunca texto livre). */
const SORT_COLUMNS: Record<ShipmentSortField, string> = {
  createdAt: 's.createdAt',
  status: 's.status',
  resellerName: 'u.name',
  itemCount: 'cardinality(s.productIds)'
}

@Injectable()
export class ShipmentTypeOrmRepository implements ShipmentRepository {
  constructor(
    @InjectRepository(ShipmentTypeOrmEntity)
    private readonly repository: Repository<ShipmentTypeOrmEntity>
  ) {}

  async findPage(
    query: ShipmentPageQueryDto,
    scopeResellerId?: UUID
  ): Promise<ShipmentPage> {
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
      toDomain: (entities) => entities.map(ShipmentMapper.toDomain)
    })
  }

  private applyFilters(
    qb: SelectQueryBuilder<ShipmentTypeOrmEntity>,
    query: ShipmentPageQueryDto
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

  async findAll(): Promise<Shipment[]> {
    const entities = await this.repository.find()
    return entities.map(ShipmentMapper.toDomain)
  }

  async findAllByResellerId(resellerId: UUID): Promise<Shipment[]> {
    const entities = await this.repository.find({ where: { resellerId } })
    return entities.map(ShipmentMapper.toDomain)
  }

  async findById(id: UUID): Promise<Shipment | null> {
    const entity = await this.repository.findOne({ where: { id } })
    if (!entity) return null
    return ShipmentMapper.toDomain(entity)
  }

  async create(shipment: Shipment): Promise<Shipment> {
    const entity = ShipmentMapper.toTypeOrm(shipment)
    const savedEntity = await this.repository.save(entity)
    return ShipmentMapper.toDomain(savedEntity)
  }

  async update(shipment: Shipment): Promise<Shipment> {
    const entity = ShipmentMapper.toTypeOrm(shipment)
    const updatedEntity = await this.repository.save(entity)
    return ShipmentMapper.toDomain(updatedEntity)
  }

  async updateStatus(id: UUID, status: ShipmentStatus): Promise<Shipment> {
    await this.repository.update(id, { status })
    const updatedEntity = await this.repository.findOne({ where: { id } })
    if (!updatedEntity) throw new NotFoundException('Shipment not found')
    return ShipmentMapper.toDomain(updatedEntity)
  }

  async delete(id: UUID): Promise<void> {
    await this.repository.delete(id)
  }
}
