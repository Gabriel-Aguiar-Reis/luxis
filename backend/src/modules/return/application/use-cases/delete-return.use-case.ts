import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException
} from '@nestjs/common'
import { ReturnRepository } from '@/modules/return/domain/repositories/return.repository'
import { ReturnStatus } from '@/modules/return/domain/enums/return-status.enum'
import { UUID } from 'crypto'

@Injectable()
export class DeleteReturnUseCase {
  constructor(
    @Inject('ReturnRepository')
    private readonly returnRepository: ReturnRepository
  ) {}

  async execute(id: UUID) {
    const returnEntity = await this.returnRepository.findById(id)
    if (!returnEntity) {
      throw new NotFoundException('Devolução não encontrada.')
    }

    if (returnEntity.status !== ReturnStatus.PENDING) {
      throw new BadRequestException(
        'Apenas devoluções pendentes podem ser excluídas.'
      )
    }

    await this.returnRepository.delete(id)
  }
}
