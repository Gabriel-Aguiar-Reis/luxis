import { Injectable, Inject } from '@nestjs/common'
import { ShipmentRepository } from '@/modules/shipment/domain/repositories/shipment.repository'
import { Shipment } from '@/modules/shipment/domain/entities/shipment.entity'
import { UserRepository } from '@/modules/user/domain/repositories/user.repository'
import { ProductRepository } from '@/modules/product/domain/repositories/product.repository'
import { ProductModelRepository } from '@/modules/product-model/domain/repositories/product-model.repository'
import { UserPayload } from '@/shared/infra/auth/interfaces/user-payload.interface'
import { Role } from '@/modules/user/domain/enums/user-role.enum'
import { GetShipmentDto } from '@/modules/shipment/application/dtos/get-shipment.dto'

function getFullName(user?: {
  name?: { getValue?: () => string }
  surname?: { getValue?: () => string }
}) {
  if (!user) return ''
  const name = user.name?.getValue?.() || ''
  const surname = user.surname?.getValue?.() || ''
  return (name + ' ' + surname).trim()
}

@Injectable()
export class GetAllShipmentUseCase {
  constructor(
    @Inject('ShipmentRepository')
    private readonly shipmentRepository: ShipmentRepository,
    @Inject('UserRepository')
    private readonly userRepository: UserRepository,
    @Inject('ProductRepository')
    private readonly productRepository: ProductRepository,
    @Inject('ProductModelRepository')
    private readonly productModelRepository: ProductModelRepository
  ) {}

  async execute(user: UserPayload): Promise<GetShipmentDto[]> {
    const shipments =
      user.role === Role.RESELLER
        ? await this.shipmentRepository.findAllByResellerId(user.id)
        : await this.shipmentRepository.findAll()
    return this.enrich(shipments)
  }

  /** Junta revendedora e peças (com modelo) aos romaneios. */
  async enrich(shipments: Shipment[]): Promise<GetShipmentDto[]> {
    if (shipments.length === 0) return []
    const resellerIds = [...new Set(shipments.map((s) => s.resellerId))]
    const allProductIds = shipments.flatMap((s) => s.productIds)
    const [resellers, products] = await Promise.all([
      this.userRepository.findManyByIds(resellerIds),
      this.productRepository.findManyByIds(allProductIds)
    ])
    const allModelIds = [...new Set(products.map((p) => p.modelId))]
    const models =
      allModelIds.length > 0
        ? await this.productModelRepository.findManyByIds(allModelIds)
        : []
    const resellerMap = new Map(resellers.map((r) => [r.id, r]))
    const productMap = new Map(products.map((p) => [p.id, p]))
    const modelMap = new Map(models.map((m) => [m.id, m]))

    return shipments.map((shipment) => ({
      id: shipment.id,
      resellerId: shipment.resellerId,
      resellerName: getFullName(resellerMap.get(shipment.resellerId)),
      createdAt: shipment.createdAt,
      status: shipment.status,
      products: shipment.productIds
        .map((id) => productMap.get(id))
        .filter((p): p is (typeof products)[number] => !!p)
        .map((p) => {
          const model = modelMap.get(p.modelId)
          if (!model) return undefined
          return {
            id: p.id,
            modelId: p.modelId,
            modelName: model.name,
            serialNumber: p.serialNumber,
            salePrice: p.salePrice
          }
        })
        .filter((p): p is NonNullable<typeof p> => !!p)
    }))
  }
}
