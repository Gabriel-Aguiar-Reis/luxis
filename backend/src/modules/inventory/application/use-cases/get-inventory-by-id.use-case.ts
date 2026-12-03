import { GetInventoryByIdReturnDto } from '@/modules/inventory/application/dtos/get-inventory-by-id-return.dto'
import { InventoryService } from '@/modules/inventory/application/services/inventory.service'
import { ProductModelRepository } from '@/modules/product-model/domain/repositories/product-model.repository'
import { ProductRepository } from '@/modules/product/domain/repositories/product.repository'
import { Role } from '@/modules/user/domain/enums/user-role.enum'
import { UserRepository } from '@/modules/user/domain/repositories/user.repository'
import { UserPayload } from '@/shared/infra/auth/interfaces/user-payload.interface'
import {
  Injectable,
  Inject,
  NotFoundException,
  ForbiddenException
} from '@nestjs/common'
import { UUID } from 'crypto'

@Injectable()
export class GetInventoryByIdUseCase {
  constructor(
    private readonly inventoryService: InventoryService,
    @Inject('ProductRepository')
    private readonly productRepository: ProductRepository,
    @Inject('ProductModelRepository')
    private readonly productModelRepository: ProductModelRepository,
    @Inject('UserRepository')
    private readonly userRepository: UserRepository
  ) {}

  async execute(
    id: UUID,
    user: UserPayload
  ): Promise<GetInventoryByIdReturnDto> {
    // Revendedora só pode consultar o próprio inventário.
    if (user.role === Role.RESELLER && id !== user.id) {
      throw new ForbiddenException(
        'Você só pode consultar o seu próprio estoque.'
      )
    }

    const [inventory, reseller] = await Promise.all([
      this.inventoryService.getInventory(id, user),
      this.userRepository.findById(id)
    ])
    if (!inventory) {
      throw new NotFoundException('Estoque não encontrado.')
    }
    if (!reseller) {
      throw new NotFoundException('Revendedora não encontrada.')
    }

    const products = await this.productRepository.findManyByIds(
      inventory.products
    )
    const modelIds = [...new Set(products.map((p) => p.modelId))]
    const models = await this.productModelRepository.findManyByIds(modelIds)
    const modelMap = new Map(models.map((m) => [m.id, m]))
    const productMap = new Map(products.map((p) => [p.id, p]))

    const name = reseller.name?.getValue?.() || ''
    const surname = reseller.surname?.getValue?.() || ''

    return {
      resellerId: inventory.resellerId,
      resellerName: `${name} ${surname}`.trim(),
      products: inventory.products.map((pid) => {
        const prod = productMap.get(pid)
        if (!prod) {
          throw new NotFoundException(
            'Uma das peças do estoque não foi encontrada.'
          )
        }
        return prod
      }),
      productModels: modelMap.size > 0 ? Array.from(modelMap.values()) : []
    }
  }
}
