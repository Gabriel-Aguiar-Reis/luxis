import { ForbiddenException, Inject, Injectable } from '@nestjs/common'
import { ReturnPageQueryDto } from '@/modules/return/application/dtos/return-page-query.dto'
import { ReturnPageResponseDto } from '@/modules/return/application/dtos/return-page-response.dto'
import { GetAllReturnUseCase } from '@/modules/return/application/use-cases/get-all-return.use-case'
import { ReturnRepository } from '@/modules/return/domain/repositories/return.repository'
import { Role } from '@/modules/user/domain/enums/user-role.enum'
import { UserPayload } from '@/shared/infra/auth/interfaces/user-payload.interface'

@Injectable()
export class GetReturnPageUseCase {
  constructor(
    @Inject('ReturnRepository')
    private readonly repository: ReturnRepository,
    private readonly shipmentEnricher: GetAllReturnUseCase
  ) {}

  async execute(
    query: ReturnPageQueryDto,
    user: UserPayload
  ): Promise<ReturnPageResponseDto> {
    let page
    if (user.role === Role.ADMIN || user.role === Role.ASSISTANT) {
      page = await this.repository.findPage(query)
    } else if (user.role === Role.RESELLER) {
      // A revendedora só pagina os próprios registros.
      page = await this.repository.findPage(query, user.id)
    } else {
      throw new ForbiddenException('Você não tem permissão para esta consulta.')
    }
    return {
      items: await this.shipmentEnricher.enrich(page.items),
      total: page.total,
      page: query.page ?? 1,
      limit: query.limit ?? 50,
      statusCounts: page.statusCounts
    }
  }
}
