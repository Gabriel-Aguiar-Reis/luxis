import { Shipment } from '@/modules/shipment/domain/entities/shipment.entity'
import { ShipmentStatus } from '@/modules/shipment/domain/enums/shipment-status.enum'
import { UUID } from 'crypto'
import { ShipmentPageQueryDto } from '@/modules/shipment/application/dtos/shipment-page-query.dto'

export type ShipmentPage = {
  items: Shipment[]
  total: number
  statusCounts: Record<string, number>
}

export abstract class ShipmentRepository {
  /** `scopeResellerId` restringe a consulta aos registros de uma revendedora. */
  abstract findPage(
    query: ShipmentPageQueryDto,
    scopeResellerId?: UUID
  ): Promise<ShipmentPage>
  abstract findAll(): Promise<Shipment[]>
  abstract findAllByResellerId(resellerId: UUID): Promise<Shipment[]>
  abstract findById(id: UUID): Promise<Shipment | null>
  abstract create(shipment: Shipment): Promise<Shipment>
  abstract update(shipment: Shipment): Promise<Shipment>
  abstract updateStatus(id: UUID, status: ShipmentStatus): Promise<Shipment>
  abstract delete(id: UUID): Promise<void>
}
