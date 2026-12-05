import { Lead } from '@/modules/lead/domain/entities/lead.entity'
import { AppAbility } from '@/shared/infra/auth/casl/casl-ability.factory'
import { Actions } from '@/shared/infra/auth/enums/actions.enum'
import { IPolicy } from '@/shared/infra/auth/interfaces/policy-handler.interface'

/** Só quem gerencia todos os leads (administração): lista geral. */
export class ManageLeadPolicy implements IPolicy {
  handle(ability: AppAbility): boolean {
    return ability.can(Actions.Manage, Lead)
  }
}
