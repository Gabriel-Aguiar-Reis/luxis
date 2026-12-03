import { totalReturnsInPeriod } from '@/shared/infra/persistence/typeorm/kpi/admin/return-read-methods/total-returns-in-period'

// Query builder falso: encadeável, devolve o que o teste definiu.
function fluent(result: { count?: number; raw?: unknown[] }) {
  const qb: Record<string, unknown> = {}
  for (const method of [
    'andWhere',
    'where',
    'select',
    'take',
    'skip',
    'innerJoin'
  ]) {
    qb[method] = jest.fn(() => qb)
  }
  qb.getCount = jest.fn(async () => result.count ?? 0)
  qb.getRawMany = jest.fn(async () => result.raw ?? [])
  return qb
}

const period = { start: new Date('2026-12-01'), end: new Date('2026-12-31') }

describe('KPI de devoluções: valor', () => {
  it('totalReturnsInPeriod soma o salePrice das peças devolvidas', async () => {
    const returnRepo = {
      createQueryBuilder: jest.fn(() =>
        fluent({ raw: [{ productIds: ['a', 'b'] }, { productIds: ['c'] }] })
      )
    }
    const productRepo = {
      createQueryBuilder: jest.fn(() =>
        fluent({
          raw: [
            { salePrice: '100.00' },
            { salePrice: '50.00' },
            { salePrice: '80.50' }
          ]
        })
      )
    }
    const result = await totalReturnsInPeriod(
      returnRepo as never,
      productRepo as never,
      period as never
    )
    expect(result.totalReturns).toBe(2)
    expect(result.totalValue).toBe('230.50')
  })

  it('totalValue é 0.00 quando não há devoluções no período', async () => {
    const returnRepo = {
      createQueryBuilder: jest.fn(() => fluent({ raw: [] }))
    }
    const productRepo = { createQueryBuilder: jest.fn() }
    const result = await totalReturnsInPeriod(
      returnRepo as never,
      productRepo as never,
      period as never
    )
    expect(result).toMatchObject({ totalReturns: 0, totalValue: '0.00' })
    expect(productRepo.createQueryBuilder).not.toHaveBeenCalled()
  })

  it('totalReturnsInPeriod ignora limit/page: o agregado cobre o período todo', async () => {
    const returnQb = fluent({ raw: [{ productIds: ['a'] }] })
    const returnRepo = { createQueryBuilder: jest.fn(() => returnQb) }
    const productRepo = {
      createQueryBuilder: jest.fn(() =>
        fluent({ raw: [{ salePrice: '10.00' }] })
      )
    }
    await totalReturnsInPeriod(
      returnRepo as never,
      productRepo as never,
      { ...period, limit: 10, page: 2 } as never
    )
    expect(returnQb.take).not.toHaveBeenCalled()
    expect(returnQb.skip).not.toHaveBeenCalled()
  })
})
