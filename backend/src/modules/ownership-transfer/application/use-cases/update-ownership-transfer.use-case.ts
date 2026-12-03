import { OwnershipTransfer } from '@/modules/ownership-transfer/domain/entities/ownership-transfer.entity'
import { OwnershipTransferStatus } from '@/modules/ownership-transfer/domain/enums/ownership-transfer-status.enum'
import { OwnershipTransferRepository } from '@/modules/ownership-transfer/domain/repositories/ownership-transfer.repository'
import { UpdateOwnershipTransferDto } from '@/modules/ownership-transfer/application/dtos/update-ownership-transfer.dto'
import { OwnershipTransferValidations } from '@/modules/ownership-transfer/application/services/ownership-transfer.validator'
import {
  Injectable,
  Inject,
  NotFoundException,
  BadRequestException
} from '@nestjs/common'
import { UUID } from 'crypto'
import { DataSource } from 'typeorm'

@Injectable()
export class UpdateOwnershipTransferUseCase {
  constructor(
    @Inject('OwnershipTransferRepository')
    private readonly ownershipTransferRepository: OwnershipTransferRepository,
    @Inject('DataSource')
    private readonly dataSource: DataSource
  ) {}

  async execute(
    id: UUID,
    input: UpdateOwnershipTransferDto
  ): Promise<OwnershipTransfer> {
    let ownershipTransfer = await this.ownershipTransferRepository.findById(id)
    if (!ownershipTransfer) {
      throw new NotFoundException('Transferência não encontrada.')
    }
    if (ownershipTransfer.status !== OwnershipTransferStatus.PENDING) {
      throw new BadRequestException(
        'Apenas transferências pendentes podem ser editadas.'
      )
    }

    const productId = input.productId ?? ownershipTransfer.productId
    const fromResellerId =
      input.fromResellerId ?? ownershipTransfer.fromResellerId
    const toResellerId = input.toResellerId ?? ownershipTransfer.toResellerId

    await OwnershipTransferValidations.assertTransferable(
      this.dataSource.manager,
      { productId, fromResellerId, toResellerId }
    )

    ownershipTransfer = new OwnershipTransfer(
      ownershipTransfer.id,
      productId,
      fromResellerId,
      toResellerId,
      input.transferDate ?? ownershipTransfer.transferDate,
      ownershipTransfer.status
    )
    return await this.ownershipTransferRepository.update(ownershipTransfer)
  }
}
