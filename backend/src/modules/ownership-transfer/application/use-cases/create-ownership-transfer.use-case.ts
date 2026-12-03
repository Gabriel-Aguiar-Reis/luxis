import { OwnershipTransfer } from '@/modules/ownership-transfer/domain/entities/ownership-transfer.entity'
import { OwnershipTransferStatus } from '@/modules/ownership-transfer/domain/enums/ownership-transfer-status.enum'
import { OwnershipTransferRepository } from '@/modules/ownership-transfer/domain/repositories/ownership-transfer.repository'
import { CreateOwnershipTransferDto } from '@/modules/ownership-transfer/application/dtos/create-ownership-transfer.dto'
import { OwnershipTransferValidations } from '@/modules/ownership-transfer/application/services/ownership-transfer.validator'
import { Injectable, Inject, BadRequestException } from '@nestjs/common'
import { DataSource } from 'typeorm'
import * as crypto from 'crypto'
import { UserPayload } from '@/shared/infra/auth/interfaces/user-payload.interface'
import { Role } from '@/modules/user/domain/enums/user-role.enum'

@Injectable()
export class CreateOwnershipTransferUseCase {
  constructor(
    @Inject('OwnershipTransferRepository')
    private readonly ownershipTransferRepository: OwnershipTransferRepository,
    @Inject('DataSource')
    private readonly dataSource: DataSource
  ) {}

  async execute(
    input: CreateOwnershipTransferDto,
    user: UserPayload
  ): Promise<OwnershipTransfer> {
    // Revendedora só transfere do próprio estoque: a origem é sempre ela.
    const fromResellerId =
      user.role === Role.RESELLER ? user.id : input.fromResellerId

    if (!fromResellerId) {
      throw new BadRequestException(
        'Informe a revendedora de origem da transferência.'
      )
    }

    await OwnershipTransferValidations.assertTransferable(
      this.dataSource.manager,
      {
        productId: input.productId,
        fromResellerId,
        toResellerId: input.toResellerId
      }
    )

    const ownershipTransfer = new OwnershipTransfer(
      crypto.randomUUID(),
      input.productId,
      fromResellerId,
      input.toResellerId,
      input.transferDate || new Date(),
      OwnershipTransferStatus.PENDING
    )

    return await this.ownershipTransferRepository.create(ownershipTransfer)
  }
}
