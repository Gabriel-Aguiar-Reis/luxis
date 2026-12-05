import {
  ConflictException,
  Inject,
  Injectable,
  NotFoundException
} from '@nestjs/common'
import { UUID } from 'crypto'
import { LeadStatusResponseDto } from '@/modules/lead/application/dtos/lead.dto'
import { CustomerPortfolioService } from '@/modules/customer-portfolio/application/services/customer-portfolio.service'
import { LeadStatus } from '@/modules/lead/domain/enums/lead-status.enum'
import {
  LEAD_REPOSITORY,
  LeadRepository
} from '@/modules/lead/domain/repositories/lead.repository'
import {
  canTransition,
  isHandledStatus
} from '@/modules/lead/domain/services/lead-status'
import { Role } from '@/modules/user/domain/enums/user-role.enum'
import { UserPayload } from '@/shared/infra/auth/interfaces/user-payload.interface'

@Injectable()
export class UpdateLeadStatusUseCase {
  constructor(
    @Inject(LEAD_REPOSITORY)
    private readonly leads: LeadRepository,
    @Inject('CustomerPortfolioService')
    private readonly portfolio: CustomerPortfolioService
  ) {}

  /**
   * Revendedora só muda o lead que é dela: de outra revendedora, da
   * administração ou inexistente, a resposta é o MESMO 404 (não revela
   * existência). A administração muda qualquer um. Lead atendido
   * (CONTACTED/SOLD) coloca a cliente na carteira da revendedora dona.
   */
  async execute(
    user: UserPayload,
    id: string,
    to: LeadStatus
  ): Promise<LeadStatusResponseDto> {
    const lead = await this.leads.findById(id)
    if (!lead) throw this.notFound()
    if (user.role === Role.RESELLER && lead.resellerId !== user.id) {
      throw this.notFound()
    }
    if (!canTransition(lead.status, to)) {
      throw new ConflictException(
        `Transição de status inválida: ${lead.status} → ${to}`
      )
    }

    // Antes de gravar: a entrada na carteira é idempotente, então uma nova
    // tentativa depois de falha parcial não perde a cliente.
    if (isHandledStatus(to) && lead.resellerId) {
      await this.portfolio.addCustomerOnLeadHandled(
        lead.resellerId as UUID,
        lead.customerId
      )
    }

    const updated = await this.leads.transition(
      lead.id,
      lead.status,
      to,
      new Date()
    )
    // Outra requisição mudou o status no meio do caminho
    if (!updated) throw new ConflictException('O lead mudou de status')
    return { id: updated.id, status: updated.status }
  }

  private notFound() {
    return new NotFoundException('Lead not found')
  }
}
