import { ForbiddenException, Inject, Injectable } from '@nestjs/common'
import { ShipmentPageQueryDto } from '@/modules/shipment/application/dtos/shipment-page-query.dto'
import { ShipmentPageResponseDto } from '@/modules/shipment/application/dtos/shipment-page-response.dto'
import { GetAllShipmentUseCase } from '@/modules/shipment/application/use-cases/get-all-shipment.use-case'
import { ShipmentRepository } from '@/modules/shipment/domain/repositories/shipment.repository'
import { Role } from '@/modules/user/domain/enums/user-role.enum'
import { UserPayload } from '@/shared/infra/auth/interfaces/user-payload.interface'

@Injectable()
export class GetShipmentPageUseCase {
  constructor(
    @Inject('ShipmentRepository')
    private readonly repository: ShipmentRepository,
    private readonly getAllUseCase: GetAllShipmentUseCase
  ) {}

  async execute(
    query: ShipmentPageQueryDto,
    user: UserPayload
  ): Promise<ShipmentPageResponseDto> {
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
      items: await this.getAllUseCase.enrich(page.items),
      total: page.total,
      page: query.page ?? 1,
      limit: query.limit ?? 50,
      statusCounts: page.statusCounts
    }
  }
}
