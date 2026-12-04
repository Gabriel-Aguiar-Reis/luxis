import { ForbiddenException, Inject, Injectable } from '@nestjs/common'
import { SalePageQueryDto } from '@/modules/sale/application/dtos/sale-page-query.dto'
import { SalePageResponseDto } from '@/modules/sale/application/dtos/sale-page-response.dto'
import { GetAllSaleUseCase } from '@/modules/sale/application/use-cases/get-all-sale.use-case'
import { SaleRepository } from '@/modules/sale/domain/repositories/sale.repository'
import { Role } from '@/modules/user/domain/enums/user-role.enum'
import { UserPayload } from '@/shared/infra/auth/interfaces/user-payload.interface'

@Injectable()
export class GetSalesPageUseCase {
  constructor(
    @Inject('SaleRepository')
    private readonly saleRepository: SaleRepository,
    private readonly getAllSaleUseCase: GetAllSaleUseCase
  ) {}

  async execute(
    query: SalePageQueryDto,
    user: UserPayload
  ): Promise<SalePageResponseDto> {
    let page
    if (user.role === Role.ADMIN || user.role === Role.ASSISTANT) {
      page = await this.saleRepository.findPage(query)
    } else if (user.role === Role.RESELLER) {
      // A revendedora só pagina as próprias vendas.
      page = await this.saleRepository.findPage(query, user.id)
    } else {
      throw new ForbiddenException(
        'Você não tem permissão para consultar as vendas.'
      )
    }
    return {
      items: await this.getAllSaleUseCase.enrich(page.items),
      total: page.total,
      page: query.page ?? 1,
      limit: query.limit ?? 50,
      statusCounts: page.statusCounts,
      totals: page.totals
    }
  }
}
