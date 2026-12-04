import { ForbiddenException, Inject, Injectable } from '@nestjs/common'
import { OwnershipTransferPageQueryDto } from '@/modules/ownership-transfer/application/dtos/ownership-transfer-page-query.dto'
import { OwnershipTransferPageResponseDto } from '@/modules/ownership-transfer/application/dtos/ownership-transfer-page-response.dto'
import { GetAllOwnershipTransferUseCase } from '@/modules/ownership-transfer/application/use-cases/get-all-ownership-transfer.use-case'
import { OwnershipTransferRepository } from '@/modules/ownership-transfer/domain/repositories/ownership-transfer.repository'
import { Role } from '@/modules/user/domain/enums/user-role.enum'
import { UserPayload } from '@/shared/infra/auth/interfaces/user-payload.interface'

@Injectable()
export class GetOwnershipTransferPageUseCase {
  constructor(
    @Inject('OwnershipTransferRepository')
    private readonly repository: OwnershipTransferRepository,
    private readonly shipmentEnricher: GetAllOwnershipTransferUseCase
  ) {}

  async execute(
    query: OwnershipTransferPageQueryDto,
    user: UserPayload
  ): Promise<OwnershipTransferPageResponseDto> {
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
