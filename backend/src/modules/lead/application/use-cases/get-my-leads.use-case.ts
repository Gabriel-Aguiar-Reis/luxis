import { Inject, Injectable } from '@nestjs/common'
import {
  ResellerLeadPageQueryDto,
  ResellerLeadPageDto
} from '@/modules/lead/application/dtos/lead.dto'
import {
  LEAD_REPOSITORY,
  LeadRepository
} from '@/modules/lead/domain/repositories/lead.repository'
import { UserPayload } from '@/shared/infra/auth/interfaces/user-payload.interface'

@Injectable()
export class GetMyLeadsUseCase {
  constructor(
    @Inject(LEAD_REPOSITORY)
    private readonly leads: LeadRepository
  ) {}

  /**
   * Só os leads da própria revendedora, mais novos primeiro. O nome e o
   * telefone da cliente saem aqui porque o lead existir para ela é a razão
   * do contato; CPF, e-mail, CEP e coordenadas nunca entram na consulta.
   */
  async execute(
    user: UserPayload,
    query: ResellerLeadPageQueryDto
  ): Promise<ResellerLeadPageDto> {
    const page = query.page ?? 1
    const limit = query.limit ?? 20
    const { items, total } = await this.leads.pageForReseller(
      user.id,
      page,
      limit,
      query.status
    )
    return {
      items: items.map((r) => ({
        id: r.id,
        code: r.code,
        productName: r.productName,
        status: r.status,
        createdAt: r.createdAt,
        customer: { name: r.customerName, phone: r.customerPhone }
      })),
      total,
      page,
      limit
    }
  }
}
