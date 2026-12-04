import {
  OwnershipTransfer,
  TransferItem
} from '@/modules/ownership-transfer/domain/entities/ownership-transfer.entity'
import { OwnershipTransferStatus } from '@/modules/ownership-transfer/domain/enums/ownership-transfer-status.enum'
import { OwnershipTransferRepository } from '@/modules/ownership-transfer/domain/repositories/ownership-transfer.repository'
import { CreateOwnershipTransferDto } from '@/modules/ownership-transfer/application/dtos/create-ownership-transfer.dto'
import { OwnershipTransferValidations } from '@/modules/ownership-transfer/application/services/ownership-transfer.validator'
import { Injectable, Inject, BadRequestException } from '@nestjs/common'
import { DataSource } from 'typeorm'
import * as crypto from 'crypto'
import { UserPayload } from '@/shared/infra/auth/interfaces/user-payload.interface'
import { Role } from '@/modules/user/domain/enums/user-role.enum'
import { ItemStatus } from '@/shared/domain/item-decision'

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
        productIds: input.productIds,
        fromResellerId,
        toResellerId: input.toResellerId
      }
    )

    if (input.correctsId) {
      await this.assertCorrection(
        input.correctsId,
        input.productIds,
        fromResellerId,
        input.toResellerId
      )
    }

    const ownershipTransfer = new OwnershipTransfer(
      crypto.randomUUID(),
      input.productIds.map((productId) => new TransferItem(productId)),
      fromResellerId,
      input.toResellerId,
      input.transferDate || new Date(),
      OwnershipTransferStatus.PENDING,
      input.correctsId ?? null
    )

    return await this.ownershipTransferRepository.create(ownershipTransfer)
  }

  /**
   * Correção: devolve à doadora peças que ela já tinha transferido (registro
   * "feito") e que a recebedora agora quer corrigir. Só liga os registros; o
   * estoque continua sendo movido apenas por registros concluídos.
   */
  private async assertCorrection(
    correctsId: crypto.UUID,
    productIds: crypto.UUID[],
    fromResellerId: crypto.UUID,
    toResellerId: crypto.UUID
  ): Promise<void> {
    const original = await this.ownershipTransferRepository.findById(correctsId)
    if (!original) {
      throw new BadRequestException('A transferência a corrigir não existe.')
    }
    if (original.status !== OwnershipTransferStatus.FINISHED) {
      throw new BadRequestException(
        'Só é possível corrigir uma transferência já concluída.'
      )
    }
    if (
      original.toResellerId !== fromResellerId ||
      original.fromResellerId !== toResellerId
    ) {
      throw new BadRequestException(
        'A correção deve devolver as peças a quem as transferiu.'
      )
    }
    const moved = new Set(
      original.items
        .filter((item) => item.status === ItemStatus.DONE)
        .map((item) => item.productId)
    )
    if (productIds.some((productId) => !moved.has(productId))) {
      throw new BadRequestException(
        'A correção só pode incluir peças que foram transferidas no registro original.'
      )
    }
  }
}
