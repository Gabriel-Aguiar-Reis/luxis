import { Inject, Injectable } from '@nestjs/common'
import { ReturnRepository } from '@/modules/return/domain/repositories/return.repository'
import { Return } from '@/modules/return/domain/entities/return.entity'
import { UserPayload } from '@/shared/infra/auth/interfaces/user-payload.interface'
import { Role } from '@/modules/user/domain/enums/user-role.enum'
import { GetAllReturnDto } from '@/modules/return/application/dtos/get-all-return.dto'
import { UserRepository } from '@/modules/user/domain/repositories/user.repository'
import { ProductRepository } from '@/modules/product/domain/repositories/product.repository'
import { ProductModelRepository } from '@/modules/product-model/domain/repositories/product-model.repository'

@Injectable()
export class GetAllReturnUseCase {
  constructor(
    @Inject('ReturnRepository')
    private readonly returnRepository: ReturnRepository,
    @Inject('UserRepository')
    private readonly userRepository: UserRepository,
    @Inject('ProductRepository')
    private readonly productRepository: ProductRepository,
    @Inject('ProductModelRepository')
    private readonly productModelRepository: ProductModelRepository
  ) {}

  async execute(user: UserPayload): Promise<GetAllReturnDto[]> {
    const returns =
      user.role === Role.RESELLER
        ? await this.returnRepository.findByResellerId(user.id)
        : await this.returnRepository.findAll()
    return this.enrich(returns)
  }

  /** Junta revendedora e peças (com modelo) às devoluções. */
  async enrich(returns: Return[]): Promise<GetAllReturnDto[]> {
    if (returns.length === 0) return []
    const resellerIds = [...new Set(returns.map((r) => r.resellerId))]
    const allProductIds = returns.flatMap((ret) => ret.productIds)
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

    return returns.map((ret) => {
      const reseller = resellerMap.get(ret.resellerId)
      const resellerName = reseller
        ? `${reseller.name.getValue()} ${reseller.surname.getValue()}`.trim()
        : ''
      return {
        id: ret.id,
        resellerId: ret.resellerId,
        resellerName,
        status: ret.status,
        createdAt: ret.createdAt,
        products: ret.items.flatMap((item) => {
          const p = productMap.get(item.productId)
          if (!p) return []
          return [
            {
              productId: p.id,
              productModelName: modelMap.get(p.modelId)!.name,
              serialNumber: p.serialNumber,
              status: item.status,
              reason: item.reason
            }
          ]
        })
      }
    })
  }
}
