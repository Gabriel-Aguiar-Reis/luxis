import { OwnershipTransferRepository } from '@/modules/ownership-transfer/domain/repositories/ownership-transfer.repository'
import { OwnershipTransferStatus } from '@/modules/ownership-transfer/domain/enums/ownership-transfer-status.enum'
import {
  Injectable,
  Inject,
  NotFoundException,
  BadRequestException
} from '@nestjs/common'
import { UUID } from 'crypto'

@Injectable()
export class DeleteOwnershipTransferUseCase {
  constructor(
    @Inject('OwnershipTransferRepository')
    private readonly ownershipTransferRepository: OwnershipTransferRepository
  ) {}

  async execute(id: UUID): Promise<void> {
    const ownershipTransfer =
      await this.ownershipTransferRepository.findById(id)
    if (!ownershipTransfer) {
      throw new NotFoundException('Transferência não encontrada.')
    }
    if (ownershipTransfer.status !== OwnershipTransferStatus.PENDING) {
      throw new BadRequestException(
        'Apenas transferências pendentes podem ser excluídas.'
      )
    }
    return await this.ownershipTransferRepository.delete(id)
  }
}
