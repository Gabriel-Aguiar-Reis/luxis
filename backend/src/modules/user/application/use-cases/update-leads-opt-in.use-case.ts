import {
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException
} from '@nestjs/common'
import {
  LeadsOptInResponseDto,
  UpdateLeadsOptInDto
} from '@/modules/user/application/dtos/update-leads-opt-in.dto'
import { Role } from '@/modules/user/domain/enums/user-role.enum'
import { UserRepository } from '@/modules/user/domain/repositories/user.repository'
import { UserPayload } from '@/shared/infra/auth/interfaces/user-payload.interface'

/**
 * A própria revendedora liga/desliga o recebimento de contatos de clientes do
 * site. Ligar sem coordenadas é permitido, mas devolve `hasLocation: false`:
 * sem coordenadas ela não entra no roteamento de leads.
 */
@Injectable()
export class UpdateLeadsOptInUseCase {
  constructor(
    @Inject('UserRepository') private readonly userRepo: UserRepository
  ) {}

  async execute(
    dto: UpdateLeadsOptInDto,
    requester: UserPayload
  ): Promise<LeadsOptInResponseDto> {
    if (requester.role !== Role.RESELLER) {
      throw new ForbiddenException('Somente revendedoras usam esta opção')
    }
    const user = await this.userRepo.findById(requester.id)
    if (!user) throw new NotFoundException('User not found')
    if (user.role !== Role.RESELLER) {
      throw new ForbiddenException('Somente revendedoras usam esta opção')
    }
    const updated = await this.userRepo.updateLeadsOptIn(user.id, dto.enabled)
    return {
      leadsOptIn: updated.leadsOptIn ?? false,
      hasLocation: updated.hasLocation()
    }
  }
}
