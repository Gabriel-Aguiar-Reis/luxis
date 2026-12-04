import {
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException
} from '@nestjs/common'
import { ReturnRepository } from '@/modules/return/domain/repositories/return.repository'
import { UUID } from 'crypto'
import { UserPayload } from '@/shared/infra/auth/interfaces/user-payload.interface'
import { Role } from '@/modules/user/domain/enums/user-role.enum'
import { GetAllReturnDto } from '@/modules/return/application/dtos/get-all-return.dto'
import { GetAllReturnUseCase } from '@/modules/return/application/use-cases/get-all-return.use-case'

@Injectable()
export class GetOneReturnUseCase {
  constructor(
    @Inject('ReturnRepository')
    private readonly returnRepository: ReturnRepository,
    private readonly shipmentEnricher: GetAllReturnUseCase
  ) {}

  async execute(id: UUID, user: UserPayload): Promise<GetAllReturnDto> {
    const returnEntity = await this.returnRepository.findById(id)
    if (!returnEntity) {
      throw new NotFoundException('Return not found')
    }
    if (user.role === Role.RESELLER && returnEntity.resellerId !== user.id) {
      throw new ForbiddenException('You are not allowed to access this return')
    }
    return (await this.shipmentEnricher.enrich([returnEntity]))[0]
  }
}
