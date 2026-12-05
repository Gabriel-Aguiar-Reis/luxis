import { randomUUID } from 'crypto'
import { ConflictException, NotFoundException } from '@nestjs/common'
import { UpdateLeadStatusUseCase } from '@/modules/lead/application/use-cases/update-lead-status.use-case'
import { LeadStatus } from '@/modules/lead/domain/enums/lead-status.enum'
import { Role } from '@/modules/user/domain/enums/user-role.enum'
import { makeUser } from '../helpers/stock-fixtures'
import { makeLead } from './lead-fixtures'

describe('UpdateLeadStatusUseCase', () => {
  const reseller = makeUser(Role.RESELLER)
  const other = makeUser(Role.RESELLER)
  const admin = makeUser(Role.ADMIN)

  const build = (lead: ReturnType<typeof makeLead> | null) => {
    const leads = {
      findById: jest.fn().mockResolvedValue(lead),
      transition: jest
        .fn()
        .mockImplementation(async (id, _from, to) =>
          lead ? makeLead({ id: lead.id, status: to }) : null
        )
    }
    const portfolio = {
      addCustomerOnLeadHandled: jest.fn().mockResolvedValue(undefined)
    }
    return {
      leads,
      portfolio,
      useCase: new UpdateLeadStatusUseCase(leads as never, portfolio as never)
    }
  }

  describe('transições', () => {
    it('NEW → CONTACTED → SOLD/LOST pela dona', async () => {
      const novo = makeLead({ resellerId: reseller.id })
      const a = build(novo)
      await expect(
        a.useCase.execute(reseller, novo.id, LeadStatus.CONTACTED)
      ).resolves.toEqual({ id: novo.id, status: LeadStatus.CONTACTED })

      for (const fim of [LeadStatus.SOLD, LeadStatus.LOST]) {
        const contatado = makeLead({
          resellerId: reseller.id,
          status: LeadStatus.CONTACTED
        })
        const b = build(contatado)
        await expect(
          b.useCase.execute(reseller, contatado.id, fim)
        ).resolves.toMatchObject({ status: fim })
      }
    })

    it.each([
      [LeadStatus.NEW, LeadStatus.SOLD],
      [LeadStatus.NEW, LeadStatus.LOST],
      [LeadStatus.CONTACTED, LeadStatus.CONTACTED],
      [LeadStatus.SOLD, LeadStatus.CONTACTED],
      [LeadStatus.LOST, LeadStatus.SOLD],
      [LeadStatus.EXPIRED, LeadStatus.CONTACTED]
    ])('%s → %s: 409 e nada é gravado', async (from, to) => {
      const lead = makeLead({ resellerId: reseller.id, status: from })
      const { useCase, leads, portfolio } = build(lead)
      await expect(
        useCase.execute(reseller, lead.id, to)
      ).rejects.toBeInstanceOf(ConflictException)
      expect(leads.transition).not.toHaveBeenCalled()
      expect(portfolio.addCustomerOnLeadHandled).not.toHaveBeenCalled()
    })

    it('perdeu a corrida (status mudou no meio): 409', async () => {
      const lead = makeLead({ resellerId: reseller.id })
      const { useCase, leads } = build(lead)
      leads.transition.mockResolvedValue(null)
      await expect(
        useCase.execute(reseller, lead.id, LeadStatus.CONTACTED)
      ).rejects.toBeInstanceOf(ConflictException)
    })
  })

  describe('autorização', () => {
    it('lead de OUTRA revendedora: 404, idêntico ao inexistente, e nada é alterado', async () => {
      const lead = makeLead({ resellerId: other.id })
      const alheio = build(lead)
      const inexistente = build(null)

      const e1 = await alheio.useCase
        .execute(reseller, lead.id, LeadStatus.CONTACTED)
        .catch((e) => e)
      const e2 = await inexistente.useCase
        .execute(reseller, randomUUID(), LeadStatus.CONTACTED)
        .catch((e) => e)

      expect(e1).toBeInstanceOf(NotFoundException)
      expect(e2).toBeInstanceOf(NotFoundException)
      expect(e1.getStatus()).toBe(e2.getStatus())
      expect(e1.message).toBe(e2.message)
      expect(alheio.leads.transition).not.toHaveBeenCalled()
      expect(alheio.portfolio.addCustomerOnLeadHandled).not.toHaveBeenCalled()
    })

    it('lead da administração (sem revendedora): revendedora recebe 404', async () => {
      const lead = makeLead({ resellerId: null })
      const { useCase, leads } = build(lead)
      await expect(
        useCase.execute(reseller, lead.id, LeadStatus.CONTACTED)
      ).rejects.toBeInstanceOf(NotFoundException)
      expect(leads.transition).not.toHaveBeenCalled()
    })

    it('administração altera qualquer lead (de revendedora e da administração)', async () => {
      const deRev = makeLead({ resellerId: other.id })
      const r = build(deRev)
      await expect(
        r.useCase.execute(admin, deRev.id, LeadStatus.CONTACTED)
      ).resolves.toMatchObject({ status: LeadStatus.CONTACTED })

      const daAdmin = makeLead({ resellerId: null })
      const a = build(daAdmin)
      await expect(
        a.useCase.execute(admin, daAdmin.id, LeadStatus.CONTACTED)
      ).resolves.toMatchObject({ status: LeadStatus.CONTACTED })
    })
  })

  describe('carteira (ADR-5): addCustomerOnLeadHandled', () => {
    it('CONTACTED chama com a revendedora dona e a cliente do lead', async () => {
      const lead = makeLead({ resellerId: reseller.id })
      const { useCase, portfolio, leads } = build(lead)
      await useCase.execute(reseller, lead.id, LeadStatus.CONTACTED)
      expect(portfolio.addCustomerOnLeadHandled).toHaveBeenCalledTimes(1)
      expect(portfolio.addCustomerOnLeadHandled).toHaveBeenCalledWith(
        reseller.id,
        lead.customerId
      )
      // a carteira é atualizada ANTES do status (idempotente: retry seguro)
      expect(
        portfolio.addCustomerOnLeadHandled.mock.invocationCallOrder[0]
      ).toBeLessThan(leads.transition.mock.invocationCallOrder[0])
    })

    it('SOLD também chama', async () => {
      const lead = makeLead({
        resellerId: reseller.id,
        status: LeadStatus.CONTACTED
      })
      const { useCase, portfolio } = build(lead)
      await useCase.execute(reseller, lead.id, LeadStatus.SOLD)
      expect(portfolio.addCustomerOnLeadHandled).toHaveBeenCalledWith(
        reseller.id,
        lead.customerId
      )
    })

    it('LOST não chama', async () => {
      const lead = makeLead({
        resellerId: reseller.id,
        status: LeadStatus.CONTACTED
      })
      const { useCase, portfolio } = build(lead)
      await useCase.execute(reseller, lead.id, LeadStatus.LOST)
      expect(portfolio.addCustomerOnLeadHandled).not.toHaveBeenCalled()
    })

    it('admin movendo lead de revendedora entra na carteira DA REVENDEDORA dona, não na do admin', async () => {
      const lead = makeLead({ resellerId: other.id })
      const { useCase, portfolio } = build(lead)
      await useCase.execute(admin, lead.id, LeadStatus.CONTACTED)
      expect(portfolio.addCustomerOnLeadHandled).toHaveBeenCalledWith(
        other.id,
        lead.customerId
      )
    })

    it('lead da administração não tem carteira: não chama', async () => {
      const lead = makeLead({ resellerId: null })
      const { useCase, portfolio } = build(lead)
      await useCase.execute(admin, lead.id, LeadStatus.CONTACTED)
      expect(portfolio.addCustomerOnLeadHandled).not.toHaveBeenCalled()
    })

    it('falha na carteira interrompe antes de gravar o status', async () => {
      const lead = makeLead({ resellerId: reseller.id })
      const { useCase, portfolio, leads } = build(lead)
      portfolio.addCustomerOnLeadHandled.mockRejectedValue(new Error('boom'))
      await expect(
        useCase.execute(reseller, lead.id, LeadStatus.CONTACTED)
      ).rejects.toThrow('boom')
      expect(leads.transition).not.toHaveBeenCalled()
    })
  })
})
