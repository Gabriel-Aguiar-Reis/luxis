import { ForbiddenException, Inject, Injectable } from '@nestjs/common'
import { SaleRepository } from '@/modules/sale/domain/repositories/sale.repository'
import { Role } from '@/modules/user/domain/enums/user-role.enum'
import { UserPayload } from '@/shared/infra/auth/interfaces/user-payload.interface'
import { UUID } from 'crypto'

@Injectable()
export class GetSalesSummaryUseCase {
  constructor(
    @Inject('SaleRepository')
    private readonly saleRepository: SaleRepository
  ) {}

  /** Admin e assistente veem tudo; a revendedora, só as próprias vendas. */
  private scope(user: UserPayload): UUID | undefined {
    if (user.role === Role.ADMIN || user.role === Role.ASSISTANT)
      return undefined
    if (user.role === Role.RESELLER) return user.id as UUID
    throw new ForbiddenException(
      'Você não tem permissão para consultar as vendas.'
    )
  }

  summary(user: UserPayload) {
    return this.saleRepository.summarize(this.scope(user))
  }

  customerFacts(user: UserPayload) {
    return this.saleRepository.customerFacts(this.scope(user))
  }
}
