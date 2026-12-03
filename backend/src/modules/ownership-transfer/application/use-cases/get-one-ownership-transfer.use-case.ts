import { OwnershipTransfer } from '@/modules/ownership-transfer/domain/entities/ownership-transfer.entity'
import { OwnershipTransferRepository } from '@/modules/ownership-transfer/domain/repositories/ownership-transfer.repository'
import { Role } from '@/modules/user/domain/enums/user-role.enum'
import { UserPayload } from '@/shared/infra/auth/interfaces/user-payload.interface'
import {
  Injectable,
  Inject,
  NotFoundException,
  ForbiddenException
} from '@nestjs/common'
import { UUID } from 'crypto'

@Injectable()
export class GetOneOwnershipTransferUseCase {
  constructor(
    @Inject('OwnershipTransferRepository')
    private readonly ownershipTransferRepository: OwnershipTransferRepository
  ) {}

  async execute(id: UUID, user: UserPayload): Promise<OwnershipTransfer> {
    const ownershipTransfer =
      await this.ownershipTransferRepository.findById(id)
    if (!ownershipTransfer) {
      throw new NotFoundException('Transferência não encontrada.')
    }

    // Revendedora só enxerga transferências em que é origem OU destino.
    if (
      user.role === Role.RESELLER &&
      ownershipTransfer.fromResellerId !== user.id &&
      ownershipTransfer.toResellerId !== user.id
    ) {
      throw new ForbiddenException(
        'Você não tem permissão para acessar esta transferência.'
      )
    }
    return ownershipTransfer
  }
}
