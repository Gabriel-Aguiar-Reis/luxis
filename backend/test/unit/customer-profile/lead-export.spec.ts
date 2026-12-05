import type { UUID } from 'crypto'
import { createLeadExportContributor } from '@/modules/customer/application/services/lead-export.contributor'

const CUSTOMER = '11111111-1111-4111-8111-111111111111' as UUID

describe('exportação LGPD: leads da própria cliente', () => {
  it('chave "leads", consulta só pelo id da cliente e formata as datas em ISO', async () => {
    const query = jest.fn().mockResolvedValue([
      {
        code: 'ABC234',
        product: 'Colar Estrela',
        status: 'CONTACTED',
        created_at: new Date('2026-12-01T10:00:00Z'),
        contacted_at: '2026-12-01T11:00:00Z',
        wa_opened_at: null
      }
    ])
    const contributor = createLeadExportContributor({ query })
    expect(contributor.key).toBe('leads')

    const out = (await contributor.contribute(CUSTOMER)) as unknown[]

    expect(query).toHaveBeenCalledTimes(1)
    expect(query.mock.calls[0][1]).toEqual([CUSTOMER])
    expect(out).toEqual([
      {
        code: 'ABC234',
        product: 'Colar Estrela',
        status: 'CONTACTED',
        createdAt: '2026-12-01T10:00:00.000Z',
        contactedAt: '2026-12-01T11:00:00.000Z',
        waOpenedAt: null
      }
    ])
  })

  it('não traz nada da revendedora (id, nome, WhatsApp, distância) nem da atribuição', async () => {
    const query = jest.fn().mockResolvedValue([])
    await createLeadExportContributor({ query }).contribute(CUSTOMER)
    const sql = String(query.mock.calls[0][0])
    for (const proibido of ['reseller', 'distance', 'assigned_by', 'phone']) {
      expect(sql).not.toContain(proibido)
    }
  })

  it('sem leads devolve lista vazia', async () => {
    const query = jest.fn().mockResolvedValue([])
    expect(
      await createLeadExportContributor({ query }).contribute(CUSTOMER)
    ).toEqual([])
  })
})
