import { randomUUID } from 'crypto'
import { NotFoundException } from '@nestjs/common'
import { GetLeadPageUseCase } from '@/modules/lead/application/use-cases/get-lead-page.use-case'
import { GetMyLeadsUseCase } from '@/modules/lead/application/use-cases/get-my-leads.use-case'
import { MarkLeadWaOpenedUseCase } from '@/modules/lead/application/use-cases/mark-lead-wa-opened.use-case'
import { LeadAssignedBy } from '@/modules/lead/domain/enums/lead-assigned-by.enum'
import { LeadStatus } from '@/modules/lead/domain/enums/lead-status.enum'
import { Role } from '@/modules/user/domain/enums/user-role.enum'
import { makeUser } from '../helpers/stock-fixtures'
import { collectKeys, makeCustomer } from './lead-fixtures'

describe('GetMyLeadsUseCase', () => {
  const reseller = makeUser(Role.RESELLER)

  it('consulta só os leads da própria revendedora, com paginação e padrões', async () => {
    const leads = {
      pageForReseller: jest.fn().mockResolvedValue({ items: [], total: 0 })
    }
    const useCase = new GetMyLeadsUseCase(leads as never)
    const res = await useCase.execute(reseller, {})
    expect(leads.pageForReseller).toHaveBeenCalledWith(
      reseller.id,
      1,
      20,
      undefined
    )
    expect(res).toEqual({ items: [], total: 0, page: 1, limit: 20 })
    await useCase.execute(reseller, { page: 3, limit: 5 })
    expect(leads.pageForReseller).toHaveBeenLastCalledWith(
      reseller.id,
      3,
      5,
      undefined
    )
    await useCase.execute(reseller, { status: LeadStatus.SOLD })
    expect(leads.pageForReseller).toHaveBeenLastCalledWith(
      reseller.id,
      1,
      20,
      LeadStatus.SOLD
    )
  })

  it('mostra nome e telefone da cliente, e nunca CPF, e-mail, CEP ou coordenadas', async () => {
    const leads = {
      pageForReseller: jest.fn().mockResolvedValue({
        total: 1,
        items: [
          {
            id: randomUUID(),
            code: 'AB23CD',
            productName: 'Brinco Lua',
            status: LeadStatus.NEW,
            createdAt: new Date('2026-12-05T10:00:00'),
            customerName: 'Maria Teste',
            customerPhone: '11987654321'
          }
        ]
      })
    }
    const res = await new GetMyLeadsUseCase(leads as never).execute(
      reseller,
      {}
    )
    const json = JSON.parse(JSON.stringify(res))
    expect(json.items[0].customer).toEqual({
      name: 'Maria Teste',
      phone: '11987654321'
    })
    const keys = collectKeys(json)
    for (const proibida of [
      'cpf',
      'cpfMask',
      'cpfHash',
      'cpfCipher',
      'email',
      'cep',
      'lat',
      'lng',
      'distanceKm',
      'assignedBy',
      'resellerId'
    ]) {
      expect(keys.has(proibida)).toBe(false)
    }
  })
})

describe('GetLeadPageUseCase (admin)', () => {
  it('repassa filtros e devolve cliente com cpfMask e e-mail, atribuição e distância; sem cifra/hash/coordenadas', async () => {
    const resellerId = randomUUID()
    const row = {
      id: randomUUID(),
      code: 'AB23CD',
      productName: 'Brinco Lua',
      status: LeadStatus.CONTACTED,
      assignedTo: 'RESELLER' as const,
      assignedBy: LeadAssignedBy.NEAREST,
      distanceKm: 12.4,
      resellerId,
      resellerName: 'Rev Teste',
      createdAt: new Date('2026-12-05T10:00:00'),
      contactedAt: new Date('2026-12-05T11:00:00'),
      waOpenedAt: null,
      customerId: randomUUID(),
      customerName: 'Maria Teste',
      customerEmail: 'maria@example.com',
      customerCpfMask: '***.***.***-25'
    }
    const leads = {
      pageForAdmin: jest.fn().mockResolvedValue({ items: [row], total: 1 })
    }
    const start = new Date('2026-12-01T00:00:00')
    const res = await new GetLeadPageUseCase(leads as never).execute({
      status: LeadStatus.CONTACTED,
      resellerId,
      start,
      page: 2,
      limit: 10
    })
    expect(leads.pageForAdmin).toHaveBeenCalledWith({
      status: LeadStatus.CONTACTED,
      resellerId,
      start,
      end: undefined,
      search: undefined,
      sort: undefined,
      page: 2,
      limit: 10
    })
    expect(res.page).toBe(2)
    expect(res.limit).toBe(10)
    expect(res.items[0].assignedBy).toBe('NEAREST')
    expect(res.items[0].distanceKm).toBe(12.4)
    expect(res.items[0].customer).toEqual({
      id: row.customerId,
      name: 'Maria Teste',
      email: 'maria@example.com',
      cpfMask: '***.***.***-25'
    })
    const keys = collectKeys(JSON.parse(JSON.stringify(res)))
    for (const proibida of [
      'cpfHash',
      'cpfCipher',
      'cpf_hash',
      'cpf_cipher',
      'cep',
      'lat',
      'lng',
      'phone',
      'cognitoSub'
    ]) {
      expect(keys.has(proibida)).toBe(false)
    }
  })
})

describe('GetLeadPageUseCase: busca e ordenação', () => {
  it('repassa search e sort ao repositório', async () => {
    const leads = {
      pageForAdmin: jest.fn().mockResolvedValue({ items: [], total: 0 })
    }
    await new GetLeadPageUseCase(leads as never).execute({
      search: 'brinco',
      sort: 'status'
    })
    expect(leads.pageForAdmin).toHaveBeenCalledWith(
      expect.objectContaining({ search: 'brinco', sort: 'status' })
    )
  })

  it('distância nula (administração) sai como null', async () => {
    const leads = {
      pageForAdmin: jest.fn().mockResolvedValue({
        total: 1,
        items: [
          {
            id: randomUUID(),
            code: 'AB23CD',
            productName: 'Brinco Lua',
            status: LeadStatus.NEW,
            assignedTo: 'ADMIN',
            assignedBy: LeadAssignedBy.FALLBACK_ADMIN,
            distanceKm: null,
            resellerId: null,
            resellerName: null,
            createdAt: new Date(),
            contactedAt: null,
            waOpenedAt: null,
            customerId: randomUUID(),
            customerName: 'Maria',
            customerEmail: null,
            customerCpfMask: null
          }
        ]
      })
    }
    const res = await new GetLeadPageUseCase(leads as never).execute({})
    expect(res.items[0].assignedBy).toBe('FALLBACK_ADMIN')
    expect(res.items[0].distanceKm).toBeNull()
  })
})

describe('MarkLeadWaOpenedUseCase', () => {
  const principal = { sub: 'sub-1' }
  const build = (found: boolean, customer = makeCustomer()) => {
    const customers = {
      findByCognitoSub: jest.fn().mockResolvedValue(customer)
    }
    const leads = { markWaOpened: jest.fn().mockResolvedValue(found) }
    return {
      customer,
      leads,
      useCase: new MarkLeadWaOpenedUseCase(customers as never, leads as never)
    }
  }

  it('marca para a cliente dona (código normalizado em maiúsculas)', async () => {
    const { useCase, leads, customer } = build(true)
    await useCase.execute(principal, ' ab23cd ')
    expect(leads.markWaOpened).toHaveBeenCalledWith(
      'AB23CD',
      customer.id,
      expect.any(Date)
    )
  })

  it('lead de outra cliente ou inexistente: 404 igual', async () => {
    const { useCase } = build(false)
    await expect(useCase.execute(principal, 'AB23CD')).rejects.toBeInstanceOf(
      NotFoundException
    )
  })

  it('código malformado: 404 sem consultar o banco', async () => {
    const { useCase, leads } = build(true)
    for (const ruim of ['', 'abc', 'AB23C0', 'AB23CDE', "AB'--23"]) {
      await expect(useCase.execute(principal, ruim)).rejects.toBeInstanceOf(
        NotFoundException
      )
    }
    expect(leads.markWaOpened).not.toHaveBeenCalled()
  })

  it('cliente sem perfil criado: 404', async () => {
    const customers = { findByCognitoSub: jest.fn().mockResolvedValue(null) }
    const leads = { markWaOpened: jest.fn() }
    const useCase = new MarkLeadWaOpenedUseCase(
      customers as never,
      leads as never
    )
    await expect(useCase.execute(principal, 'AB23CD')).rejects.toBeInstanceOf(
      NotFoundException
    )
    expect(leads.markWaOpened).not.toHaveBeenCalled()
  })
})
