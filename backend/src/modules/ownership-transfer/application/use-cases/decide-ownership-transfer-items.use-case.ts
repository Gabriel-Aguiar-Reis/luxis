import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable
} from '@nestjs/common'
import { UUID } from 'crypto'
import { DataSource } from 'typeorm'
import { OwnershipTransfer } from '@/modules/ownership-transfer/domain/entities/ownership-transfer.entity'
import {
  loadTransferForUpdate,
  saveTransferItems
} from '@/modules/ownership-transfer/application/services/ownership-transfer-decisions'
import { Role } from '@/modules/user/domain/enums/user-role.enum'
import { decideItems, ItemDecisionInput } from '@/shared/domain/decide-items'
import {
  ItemDecision,
  ItemStatus,
  isOpenItem
} from '@/shared/domain/item-decision'
import { UserPayload } from '@/shared/infra/auth/interfaces/user-payload.interface'

/**
 * Decisões por peça (aceitar, recusar, cancelar). Quem pode o quê está em
 * `decideItems`; aqui entram o acesso ao registro e a transação.
 */
@Injectable()
export class DecideOwnershipTransferItemsUseCase {
  constructor(
    @Inject('DataSource')
    private readonly dataSource: DataSource
  ) {}

  async execute(
    id: UUID,
    decisions: ItemDecisionInput[],
    user: UserPayload
  ): Promise<OwnershipTransfer> {
    return this.run(id, user, () => decisions)
  }

  /** Aplica a mesma decisão a todas as peças em que ela cabe (em bloco). */
  async executeForAll(
    id: UUID,
    status: ItemDecision,
    user: UserPayload,
    reason?: string
  ): Promise<OwnershipTransfer> {
    return this.run(id, user, (items) => {
      const targets = items.filter((item) =>
        status === ItemStatus.ACCEPTED
          ? item.status === ItemStatus.PENDING
          : isOpenItem(item.status)
      )
      if (targets.length === 0) {
        throw new BadRequestException(
          'Esta transferência não pode mudar para a situação escolhida.'
        )
      }
      return targets.map((item) => ({
        productId: item.productId,
        status,
        reason
      }))
    })
  }

  private async run(
    id: UUID,
    user: UserPayload,
    pick: (
      items: { productId: UUID; status: ItemStatus }[]
    ) => ItemDecisionInput[]
  ): Promise<OwnershipTransfer> {
    return this.dataSource.transaction(async (manager) => {
      const loaded = await loadTransferForUpdate(manager, id)
      const { row } = loaded
      if (
        user.role === Role.RESELLER &&
        user.id !== row.fromResellerId &&
        user.id !== row.toResellerId
      ) {
        throw new ForbiddenException(
          'Você não tem permissão para acessar esta transferência.'
        )
      }
      const updated = decideItems(
        loaded.items,
        pick(loaded.items),
        { id: user.id, role: user.role },
        { creatorId: row.fromResellerId, receiverId: row.toResellerId }
      )
      return saveTransferItems(manager, loaded, updated)
    })
  }
}
