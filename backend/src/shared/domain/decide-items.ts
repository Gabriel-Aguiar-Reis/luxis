import { BadRequestException, ForbiddenException } from '@nestjs/common'
import { UUID } from 'crypto'
import { Role } from '@/modules/user/domain/enums/user-role.enum'
import { ItemDecision, ItemStatus, canDecideItem } from './item-decision'

export type DecidableItem = {
  productId: UUID
  status: ItemStatus
  reason: string | null
  decidedBy: UUID | null
  decidedAt: Date | null
}

export type ItemDecisionInput = {
  productId: UUID
  status: ItemDecision
  reason?: string
}

export type Actor = { id: UUID; role: Role }

/** Quem criou o registro e, só nas transferências, quem recebe. */
export type Parties = { creatorId: UUID; receiverId?: UUID }

// Suporte (ASSISTANT) só lê estes registros: decidir é da administradora.
const isStaff = (actor: Actor) => actor.role === Role.ADMIN

/**
 * Quem pode o quê: admin aceita, recusa e cancela; a criadora só
 * cancela; a recebedora (transferência) só recusa.
 */
function assertMayDecide(
  actor: Actor,
  parties: Parties,
  status: ItemDecision
): void {
  if (isStaff(actor)) return
  if (actor.role === Role.RESELLER) {
    if (actor.id === parties.creatorId && status === ItemStatus.CANCELLED) {
      return
    }
    if (actor.id === parties.receiverId && status === ItemStatus.REJECTED) {
      return
    }
  }
  throw new ForbiddenException('Você não pode tomar esta decisão.')
}

/**
 * Aplica decisões às peças de um registro, sem mutar a lista recebida.
 * Tudo ou nada: qualquer decisão inválida lança erro e nada é aplicado.
 */
export function decideItems<T extends DecidableItem>(
  items: readonly T[],
  decisions: readonly ItemDecisionInput[],
  actor: Actor,
  parties: Parties,
  now: Date = new Date()
): T[] {
  const result = items.map((item) => ({ ...item }))
  for (const decision of decisions) {
    const item = result.find((entry) => entry.productId === decision.productId)
    if (!item) {
      throw new BadRequestException(
        'A peça informada não faz parte do registro.'
      )
    }
    assertMayDecide(actor, parties, decision.status)
    if (!canDecideItem(item.status, decision.status)) {
      throw new BadRequestException(
        'Esta peça já foi decidida e não pode mudar de situação. Registre um novo registro com a peça correta.'
      )
    }
    item.status = decision.status
    item.reason = decision.reason?.trim() || null
    item.decidedBy = actor.id
    item.decidedAt = now
  }
  return result
}
