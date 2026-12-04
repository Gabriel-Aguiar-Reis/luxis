import { ForbiddenException, Inject, Injectable } from '@nestjs/common'
import { ProductRepository } from '@/modules/product/domain/repositories/product.repository'
import {
  ProductCategorySummaryRowDto,
  ProductSummaryRowDto
} from '@/modules/product/application/dtos/product-summary.dto'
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
    const scope = await this.scopeFor(user)
    return this.productRepo.summarize(scope)
  }

  /** Mesmo resumo, agrupado por categoria (bem menor que por modelo). */
  async executeByCategory(
    user: UserPayload
  ): Promise<ProductCategorySummaryRowDto[]> {
    const scope = await this.scopeFor(user)
    return this.productRepo.summarizeByCategory(scope)
  }

  /** Admin/assistente veem tudo (undefined); a revendedora só o próprio estoque. */
  private async scopeFor(user: UserPayload) {
    if (user.role === Role.ADMIN || user.role === Role.ASSISTANT) {
      return undefined
    }
    if (user.role === Role.RESELLER) {
      const inventory = await this.inventoryService.getInventory(user.id, user)
      return inventory?.products ?? []
    }
    throw new ForbiddenException(
      'Você não tem permissão para consultar as peças.'
    )
  }
}
