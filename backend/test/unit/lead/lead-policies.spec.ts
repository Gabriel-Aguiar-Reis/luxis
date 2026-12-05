import { Lead } from '@/modules/lead/domain/entities/lead.entity'
import { Role } from '@/modules/user/domain/enums/user-role.enum'
import { CaslAbilityFactory } from '@/shared/infra/auth/casl/casl-ability.factory'
import { LeadCaslRule } from '@/shared/infra/auth/casl/rules/lead.rules'
import { Actions } from '@/shared/infra/auth/enums/actions.enum'
import { ManageLeadPolicy } from '@/shared/infra/auth/policies/lead/manage-lead.policy'
import { ReadLeadPolicy } from '@/shared/infra/auth/policies/lead/read-lead.policy'
import { UpdateLeadPolicy } from '@/shared/infra/auth/policies/lead/update-lead.policy'
import { makeUser } from '../helpers/stock-fixtures'
import { makeLead } from './lead-fixtures'

describe('políticas CASL de lead', () => {
  const factory = new CaslAbilityFactory([new LeadCaslRule()])

  const reseller = makeUser(Role.RESELLER)
  const other = makeUser(Role.RESELLER)
  const admin = makeUser(Role.ADMIN)
  const assistant = makeUser(Role.ASSISTANT)
  const unassigned = makeUser(Role.UNASSIGNED)

  const mine = makeLead({ resellerId: reseller.id })
  const theirs = makeLead({ resellerId: other.id })
  const adminLead = makeLead({ resellerId: null })

  it('revendedora lê e atualiza só os próprios leads', () => {
    const ability = factory.createForUser(reseller)
    expect(ability.can(Actions.Read, mine)).toBe(true)
    expect(ability.can(Actions.Update, mine)).toBe(true)
    expect(ability.can(Actions.Read, theirs)).toBe(false)
    expect(ability.can(Actions.Update, theirs)).toBe(false)
    expect(ability.can(Actions.Read, adminLead)).toBe(false)
    expect(ability.can(Actions.Update, adminLead)).toBe(false)
  })

  it('revendedora não cria, apaga nem gerencia leads', () => {
    const ability = factory.createForUser(reseller)
    expect(ability.can(Actions.Create, Lead)).toBe(false)
    expect(ability.can(Actions.Delete, mine)).toBe(false)
    expect(ability.can(Actions.Manage, Lead)).toBe(false)
  })

  it('admin gerencia todos', () => {
    const ability = factory.createForUser(admin)
    for (const lead of [mine, theirs, adminLead]) {
      expect(ability.can(Actions.Read, lead)).toBe(true)
      expect(ability.can(Actions.Update, lead)).toBe(true)
      expect(ability.can(Actions.Delete, lead)).toBe(true)
    }
    expect(ability.can(Actions.Manage, Lead)).toBe(true)
  })

  it.each([
    ['assistente', assistant],
    ['sem papel', unassigned]
  ])('%s não acessa leads', (_n, user) => {
    const ability = factory.createForUser(user)
    expect(ability.can(Actions.Read, Lead)).toBe(false)
    expect(ability.can(Actions.Update, Lead)).toBe(false)
    expect(ability.can(Actions.Read, mine)).toBe(false)
  })

  it('as políticas das rotas seguem as regras', () => {
    const r = factory.createForUser(reseller)
    const a = factory.createForUser(admin)
    const s = factory.createForUser(assistant)
    expect(new ReadLeadPolicy().handle(r)).toBe(true)
    expect(new UpdateLeadPolicy().handle(r)).toBe(true)
    // lista geral é só da administração
    expect(new ManageLeadPolicy().handle(r)).toBe(false)
    expect(new ManageLeadPolicy().handle(a)).toBe(true)
    expect(new ReadLeadPolicy().handle(s)).toBe(false)
    expect(new UpdateLeadPolicy().handle(s)).toBe(false)
    expect(new ManageLeadPolicy().handle(s)).toBe(false)
  })
})
