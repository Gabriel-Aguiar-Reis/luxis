import { ForbiddenException, Inject, Injectable } from '@nestjs/common'
import { UUID } from 'crypto'
import { ProductHolderDto } from '@/modules/product/application/dtos/product-holders.dto'
import { ProductRepository } from '@/modules/product/domain/repositories/product.repository'
import { Role } from '@/modules/user/domain/enums/user-role.enum'
import { UserPayload } from '@/shared/infra/auth/interfaces/user-payload.interface'

@Injectable()
export class GetProductHoldersUseCase {
  constructor(
    @Inject('ProductRepository')
    private readonly productRepo: ProductRepository
  ) {}

  async execute(ids: UUID[], user: UserPayload): Promise<ProductHolderDto[]> {
    if (user.role !== Role.ADMIN && user.role !== Role.ASSISTANT) {
      throw new ForbiddenException(
        'Você não tem permissão para consultar quem está com as peças.'
      )
    }
    return this.productRepo.holders(ids)
  }
}
