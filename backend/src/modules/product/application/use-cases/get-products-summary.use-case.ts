import { ForbiddenException, Inject, Injectable } from '@nestjs/common'
import { ProductRepository } from '@/modules/product/domain/repositories/product.repository'
import { ProductSummaryRowDto } from '@/modules/product/application/dtos/product-summary.dto'
import { UserPayload } from '@/shared/infra/auth/interfaces/user-payload.interface'
import { Role } from '@/modules/user/domain/enums/user-role.enum'
import { IInventoryService } from '@/modules/inventory/domain/services/inventory.interface'

@Injectable()
export class GetProductsSummaryUseCase {
  constructor(
    @Inject('ProductRepository')
    private readonly productRepo: ProductRepository,
    @Inject('InventoryService')
    private readonly inventoryService: IInventoryService
  ) {}

  async execute(user: UserPayload): Promise<ProductSummaryRowDto[]> {
    if (user.role === Role.ADMIN || user.role === Role.ASSISTANT) {
      return this.productRepo.summarize()
    }
    if (user.role === Role.RESELLER) {
      // A revendedora só resume as peças do próprio estoque.
      const inventory = await this.inventoryService.getInventory(user.id, user)
      return this.productRepo.summarize(inventory?.products ?? [])
    }
    throw new ForbiddenException(
      'Você não tem permissão para consultar as peças.'
    )
  }
}
