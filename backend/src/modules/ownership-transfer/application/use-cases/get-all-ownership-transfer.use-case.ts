import { OwnershipTransfer } from '@/modules/ownership-transfer/domain/entities/ownership-transfer.entity'
import { OwnershipTransferWithSerialDto } from '@/modules/ownership-transfer/application/dtos/ownership-transfer-with-serial.dto'
import { ProductRepository } from '@/modules/product/domain/repositories/product.repository'
import { OwnershipTransferRepository } from '@/modules/ownership-transfer/domain/repositories/ownership-transfer.repository'
import { Role } from '@/modules/user/domain/enums/user-role.enum'
import { UserPayload } from '@/shared/infra/auth/interfaces/user-payload.interface'
import { Injectable, Inject } from '@nestjs/common'
import { ProductModelRepository } from '@/modules/product-model/domain/repositories/product-model.repository'
import { UserRepository } from '@/modules/user/domain/repositories/user.repository'

@Injectable()
export class GetAllOwnershipTransferUseCase {
  constructor(
    @Inject('OwnershipTransferRepository')
    private readonly ownershipTransferRepository: OwnershipTransferRepository,
    @Inject('ProductRepository')
    private readonly productRepository: ProductRepository,
    @Inject('UserRepository')
    private readonly userRepository: UserRepository,
    @Inject('ProductModelRepository')
    private readonly productModelRepository: ProductModelRepository
  ) {}

  async execute(user: UserPayload): Promise<OwnershipTransferWithSerialDto[]> {
    let transfers: OwnershipTransfer[]
    if (user.role === Role.ADMIN || user.role === Role.ASSISTANT) {
      transfers = await this.ownershipTransferRepository.findAll()
    } else {
      transfers = await this.ownershipTransferRepository.findAllByResellerId(
        user.id
      )
    }
    return this.enrich(transfers)
  }

  /** Junta peça, modelo e revendedoras às transferências. */
  async enrich(
    transfers: OwnershipTransfer[]
  ): Promise<OwnershipTransferWithSerialDto[]> {
    const productIds = [
      ...new Set(transfers.flatMap((t) => t.items.map((i) => i.productId)))
    ]
    // o vínculo mora no registro novo (correctsId): busca quem corrigiu estes
    const correctedBy = new Map(
      (
        await this.ownershipTransferRepository.findCorrections(
          transfers.map((t) => t.id)
        )
      ).map((link) => [link.correctsId, link.id])
    )
    const resellerIds = [
      ...new Set(transfers.flatMap((t) => [t.fromResellerId, t.toResellerId]))
    ]

    const [products, resellers] = await Promise.all([
      this.productRepository.findManyByIds(productIds),
      this.userRepository.findManyByIds(resellerIds)
    ])
    const modelIds = [...new Set(products.map((p) => p.modelId))]
    const models =
      modelIds.length > 0
        ? await this.productModelRepository.findManyByIds(modelIds)
        : []

    const modelMap = new Map(models.map((m) => [m.id, m]))
    const productMap = new Map(products.map((p) => [p.id, p]))
    const resellerMap = new Map(resellers.map((r) => [r.id, r]))

    function getFullName(user?: {
      name: { getValue(): string }
      surname: { getValue(): string }
    }) {
      if (!user) return ''
      const name = user.name?.getValue?.() || ''
      const surname = user.surname?.getValue?.() || ''
      return (name + ' ' + surname).trim()
    }

    return transfers.map((t) => ({
      id: t.id,
      products: t.items
        .map((item) => {
          const product = productMap.get(item.productId)
          return {
            productId: item.productId,
            serialNumber: product?.serialNumber?.getValue() ?? '',
            modelName: product
              ? (modelMap.get(product.modelId)?.name?.getValue() ?? null)
              : null,
            salePrice: product?.salePrice?.getValue() ?? null,
            status: item.status,
            reason: item.reason
          }
        })
        .sort((a, b) => a.serialNumber.localeCompare(b.serialNumber)),
      fromResellerId: t.fromResellerId,
      fromResellerName: getFullName(resellerMap.get(t.fromResellerId)),
      toResellerId: t.toResellerId,
      toResellerName: getFullName(resellerMap.get(t.toResellerId)),
      transferDate: t.transferDate,
      status: t.status,
      correctsId: t.correctsId,
      correctedById: correctedBy.get(t.id) ?? null
    }))
  }
}
