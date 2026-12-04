import { BadRequestException, Inject, Injectable } from '@nestjs/common'
import { DataSource } from 'typeorm'
import {
  Return,
  ReturnItem
} from '@/modules/return/domain/entities/return.entity'
import { ReturnRepository } from '@/modules/return/domain/repositories/return.repository'
import { CreateReturnDto } from '@/modules/return/application/dtos/create-return-dto'
import { ReturnStatus } from '@/modules/return/domain/enums/return-status.enum'
import { UserPayload } from '@/shared/infra/auth/interfaces/user-payload.interface'
import { Role } from '@/modules/user/domain/enums/user-role.enum'
import { InventoryStock } from '@/shared/infra/persistence/typeorm/inventory/inventory-stock.helper'

@Injectable()
export class CreateReturnUseCase {
  constructor(
    @Inject('ReturnRepository')
    private readonly returnRepository: ReturnRepository,
    @Inject('DataSource')
    private readonly dataSource: DataSource
  ) {}

  async execute(input: CreateReturnDto, user: UserPayload): Promise<Return> {
    const resellerId =
      user.role === Role.RESELLER ? user.id : (input.resellerId ?? undefined)

    if (!resellerId) {
      throw new BadRequestException('Informe a revendedora da devolução.')
    }

    await InventoryStock.assertOwnedAndAssigned(
      this.dataSource.manager,
      resellerId,
      input.items
    )

    const returnEntity = new Return(
      crypto.randomUUID(),
      resellerId,
      input.items.map((productId) => new ReturnItem(productId)),
      ReturnStatus.PENDING,
      new Date()
    )
    return await this.returnRepository.create(returnEntity)
  }
}
