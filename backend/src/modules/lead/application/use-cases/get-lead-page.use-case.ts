import { Inject, Injectable } from '@nestjs/common'
import { UUID } from 'crypto'
import {
  AdminLeadPageDto,
  AdminLeadPageQueryDto
} from '@/modules/lead/application/dtos/lead.dto'
import {
  LEAD_REPOSITORY,
  LeadRepository
} from '@/modules/lead/domain/repositories/lead.repository'

@Injectable()
export class GetLeadPageUseCase {
  constructor(
    @Inject(LEAD_REPOSITORY)
    private readonly leads: LeadRepository
  ) {}

  /** Visão da administração: todos os leads, com filtros; CPF só mascarado. */
  async execute(query: AdminLeadPageQueryDto): Promise<AdminLeadPageDto> {
    const page = query.page ?? 1
    const limit = query.limit ?? 20
    const { items, total } = await this.leads.pageForAdmin({
      status: query.status,
      resellerId: query.resellerId as UUID | undefined,
      start: query.start,
      end: query.end,
      search: query.search,
      sort: query.sort,
      page,
      limit
    })
    return {
      items: items.map((r) => ({
        id: r.id,
        code: r.code,
        productName: r.productName,
        status: r.status,
        assignedTo: r.assignedTo,
        assignedBy: r.assignedBy,
        distanceKm: r.distanceKm,
        resellerId: r.resellerId,
        resellerName: r.resellerName,
        createdAt: r.createdAt,
        contactedAt: r.contactedAt,
        waOpenedAt: r.waOpenedAt,
        customer: {
          id: r.customerId,
          name: r.customerName,
          email: r.customerEmail,
          cpfMask: r.customerCpfMask
        }
      })),
      total,
      page,
      limit
    }
  }
}
