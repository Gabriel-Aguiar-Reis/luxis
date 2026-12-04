import { describe, expect, it } from 'vitest'
import { toSalesPageParams } from './sales-query'

const base = {
  pageIndex: 0,
  pageSize: 50,
  sorting: [],
  columnFilters: [],
  globalFilter: ''
}

describe('toSalesPageParams', () => {
  it('traduz página (base 1), tamanho, busca e ordenação', () => {
    expect(
      toSalesPageParams({
        ...base,
        pageIndex: 1,
        pageSize: 20,
        globalFilter: ' ana ',
        sorting: [{ id: 'total', desc: true }]
      })
    ).toEqual({ page: 2, limit: 20, search: 'ana', sort: 'totalAmount:desc' })
  })

  it('ignora ordenação de coluna sem equivalente no servidor', () => {
    const params = toSalesPageParams({
      ...base,
      sorting: [{ id: 'installments', desc: false }]
    })
    expect(params.sort).toBeUndefined()
  })

  it.each([
    ['pending', ['PENDING']],
    ['open-installments', ['INSTALLMENTS_PENDING', 'INSTALLMENTS_OVERDUE']],
    ['overdue', ['INSTALLMENTS_OVERDUE']],
    ['settled', ['INSTALLMENTS_PAID', 'CONFIRMED']],
    ['cancelled', ['CANCELLED']]
  ])('a aba %s vira o grupo de status', (viewId, expected) => {
    expect(toSalesPageParams({ ...base, viewId }).status).toEqual(expected)
  })

  it('aba "all" usa o filtro de coluna e descarta valores inválidos', () => {
    const params = toSalesPageParams({
      ...base,
      viewId: 'all',
      columnFilters: [
        { id: 'status', value: ['CONFIRMED', 'LOST'] },
        { id: 'paymentMethod', value: ['PIX', 'BARTER'] }
      ]
    })
    expect(params.status).toEqual(['CONFIRMED'])
    expect(params.paymentMethod).toEqual(['PIX'])
  })

  it('traduz revendedora, total e data', () => {
    const params = toSalesPageParams({
      ...base,
      columnFilters: [
        { id: 'resellerName', value: ['r1'] },
        { id: 'total', value: [undefined, 90] },
        { id: 'saleDate', value: { from: '2026-01-01' } }
      ]
    })
    expect(params).toMatchObject({
      resellerId: ['r1'],
      maxTotal: 90,
      soldFrom: '2026-01-01'
    })
    expect(params.minTotal).toBeUndefined()
    expect(params.soldTo).toBeUndefined()
  })
})
