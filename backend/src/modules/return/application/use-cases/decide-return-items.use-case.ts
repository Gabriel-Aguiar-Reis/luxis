import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable
} from '@nestjs/common'
import { UUID } from 'crypto'
import { DataSource } from 'typeorm'
import { Return } from '@/modules/return/domain/entities/return.entity'
import {
  loadReturnForUpdate,
  saveReturnItems
} from '@/modules/return/application/services/return-decisions'
import { Role } from '@/modules/user/domain/enums/user-role.enum'
import { decideItems, ItemDecisionInput } from '@/shared/domain/decide-items'
import {
  ItemDecision,
  ItemStatus,
  isOpenItem
} from '@/shared/domain/item-decision'
import { UserPayload } from '@/shared/infra/auth/interfaces/user-payload.interface'

/**
 * Decisões por peça de uma devolução (aceitar, recusar, cancelar). A
 * revendedora que criou só cancela; quem decide o resto é a administradora.
 */
@Injectable()
export class DecideReturnItemsUseCase {
  constructor(
    @Inject('DataSource')
    private readonly dataSource: DataSource
  ) {}

  async execute(
    id: UUID,
    decisions: ItemDecisionInput[],
    user: UserPayload
  ): Promise<Return> {
    return this.run(id, user, () => decisions)
  }

  /** Aplica a mesma decisão a todas as peças em que ela cabe (em bloco). */
  async executeForAll(
    id: UUID,
    status: ItemDecision,
    user: UserPayload,
    reason?: string
  ): Promise<Return> {
    return this.run(id, user, (items) => {
      const targets = items.filter((item) =>
        status === ItemStatus.ACCEPTED
          ? item.status === ItemStatus.PENDING
          : isOpenItem(item.status)
      )
      if (targets.length === 0) {
        throw new BadRequestException(
          'Esta devolução não pode mudar para a situação escolhida.'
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
  ): Promise<Return> {
    return this.dataSource.transaction(async (manager) => {
      const loaded = await loadReturnForUpdate(manager, id)
      const { row } = loaded
      if (user.role === Role.RESELLER && user.id !== row.resellerId) {
        throw new ForbiddenException(
          'Você não tem permissão para acessar esta devolução.'
        )
      }
      const updated = decideItems(
        loaded.items,
        pick(loaded.items),
        { id: user.id, role: user.role },
        { creatorId: row.resellerId }
      )
      return saveReturnItems(manager, loaded, updated)
    })
  }
}
