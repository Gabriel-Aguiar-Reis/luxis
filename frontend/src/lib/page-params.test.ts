import { describe, expect, it } from 'vitest'
import {
  toReturnsPageParams,
  toShipmentsPageParams,
  toBatchesPageParams,
  toCustomersPageParams,
  toTransfersPageParams,
  toUsersPageParams
} from './page-params'

const base = {
  pageIndex: 1,
  pageSize: 25,
  sorting: [],
  columnFilters: [],
  globalFilter: ''
}

describe.each([
  ['romaneios', toShipmentsPageParams, 'createdAt', 'createdFrom', 'createdTo'],
  ['devoluções', toReturnsPageParams, 'createdAt', 'createdFrom', 'createdTo']
] as const)('%s', (_name, translate, dateColumn, fromKey, toKey) => {
  it('traduz página, busca e ordenação', () => {
    expect(
      translate({
        ...base,
        globalFilter: ' BPC ',
        sorting: [{ id: 'itemCount', desc: true }]
      })
    ).toEqual({ page: 2, limit: 25, search: 'BPC', sort: 'itemCount:desc' })
  })

  it('ignora ordenação de coluna sem equivalente no servidor', () => {
    expect(
      translate({ ...base, sorting: [{ id: 'models', desc: false }] }).sort
    ).toBeUndefined()
  })

  it('a aba vence o filtro de coluna; inválidos são descartados', () => {
    expect(translate({ ...base, viewId: 'pending' }).status).toEqual([
      'PENDING'
    ])
    expect(
      translate({
        ...base,
        viewId: 'all',
        columnFilters: [{ id: 'status', value: ['APPROVED', 'LOST'] }]
      }).status
    ).toEqual(['APPROVED'])
  })

  it('traduz revendedora e datas', () => {
    const params = translate({
      ...base,
      columnFilters: [
        { id: 'resellerName', value: ['r1'] },
        { id: dateColumn, value: { from: '2026-01-01' } }
      ]
    }) as Record<string, unknown>
    expect(params.resellerId).toEqual(['r1'])
    expect(params[fromKey]).toBe('2026-01-01')
    expect(params[toKey]).toBeUndefined()
  })
})

describe('transferências', () => {
  it('ordena por colunas do registro e ignora as de peça (várias por registro)', () => {
    expect(
      toTransfersPageParams({
        ...base,
        sorting: [{ id: 'toResellerName', desc: true }]
      }).sort
    ).toBe('toResellerName:desc')
    expect(
      toTransfersPageParams({
        ...base,
        sorting: [{ id: 'product', desc: false }]
      }).sort
    ).toBeUndefined()
  })

  it('aceita as abas de status novas', () => {
    expect(
      toTransfersPageParams({ ...base, viewId: 'partially_accepted' }).status
    ).toEqual(['PARTIALLY_ACCEPTED'])
    expect(
      toTransfersPageParams({ ...base, viewId: 'rejected' }).status
    ).toEqual(['REJECTED'])
  })

  it('traduz origem, destino, status e datas', () => {
    const params = toTransfersPageParams({
      ...base,
      viewId: 'finished',
      columnFilters: [
        { id: 'fromResellerName', value: ['a'] },
        { id: 'toResellerName', value: ['b'] },
        { id: 'transferDate', value: { from: '2026-01-01', to: '2026-02-01' } }
      ]
    })
    expect(params).toMatchObject({
      status: ['FINISHED'],
      fromResellerId: ['a'],
      toResellerId: ['b'],
      transferredFrom: '2026-01-01',
      transferredTo: '2026-02-01'
    })
  })
})

describe('usuárias', () => {
  it('traduz aba, papel, busca e ordenação', () => {
    expect(
      toUsersPageParams({
        ...base,
        viewId: 'disabled',
        globalFilter: 'ana',
        sorting: [{ id: 'fullName', desc: false }],
        columnFilters: [{ id: 'role', value: ['RESELLER', 'BOSS'] }]
      })
    ).toEqual({
      page: 2,
      limit: 25,
      search: 'ana',
      sort: 'fullName:asc',
      status: ['DISABLED'],
      role: ['RESELLER']
    })
  })

  it('ordenação por cidade não existe no servidor', () => {
    expect(
      toUsersPageParams({
        ...base,
        sorting: [{ id: 'cityLabel', desc: false }]
      }).sort
    ).toBeUndefined()
  })
})

describe('clientes', () => {
  it('traduz busca, ordenação e faixas de compras, gasto e última compra', () => {
    expect(
      toCustomersPageParams({
        ...base,
        globalFilter: 'ana',
        sorting: [{ id: 'totalSpent', desc: true }],
        columnFilters: [
          { id: 'purchaseCount', value: [2, undefined] },
          { id: 'totalSpent', value: [undefined, 500] },
          { id: 'lastPurchase', value: { from: '2026-11-01' } }
        ]
      })
    ).toEqual({
      page: 2,
      limit: 25,
      search: 'ana',
      sort: 'totalSpent:desc',
      minPurchases: 2,
      maxSpent: 500,
      lastPurchaseFrom: '2026-11-01'
    })
  })
})

describe('lotes', () => {
  it('traduz busca, ordenação (custo → totalCost) e período de chegada', () => {
    expect(
      toBatchesPageParams({
        ...base,
        globalFilter: 'ouro',
        sorting: [{ id: 'cost', desc: true }],
        columnFilters: [
          { id: 'arrivalDate', value: { from: '2026-10-01', to: '2026-11-30' } }
        ]
      })
    ).toEqual({
      page: 2,
      limit: 25,
      search: 'ouro',
      sort: 'totalCost:desc',
      arrivalFrom: '2026-10-01',
      arrivalTo: '2026-11-30'
    })
  })

  it('colunas calculadas no cliente não viram ordenação do servidor', () => {
    expect(
      toBatchesPageParams({
        ...base,
        sorting: [{ id: 'saleValue', desc: true }]
      }).sort
    ).toBeUndefined()
  })
})
