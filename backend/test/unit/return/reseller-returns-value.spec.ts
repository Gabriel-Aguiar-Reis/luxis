import { ReturnReadTypeormRepository } from '@/shared/infra/persistence/typeorm/kpi/reseller/return-read.typeorm.repository'

function fluent(raw: unknown[]) {
  const qb: Record<string, unknown> = {}
  for (const method of ['andWhere', 'where', 'select', 'take', 'skip']) {
    qb[method] = jest.fn(() => qb)
  }
  qb.getRawMany = jest.fn(async () => raw)
  return qb
}

const resellerId = '11111111-1111-4111-8111-111111111111' as never
const params = { start: new Date('2026-12-01'), end: new Date('2026-12-31') }

describe('KPI de devoluções da revendedora: valor', () => {
  it('returnsValueMadeByResellerId soma o salePrice das peças devolvidas por ela', async () => {
    const returnQb = fluent([{ productIds: ['a', 'b'] }, { productIds: ['c'] }])
    const returnRepo = { createQueryBuilder: jest.fn(() => returnQb) }
    const productRepo = {
      createQueryBuilder: jest.fn(() =>
        fluent([
          { salePrice: '100.00' },
          { salePrice: '50.00' },
          { salePrice: '80.50' }
        ])
      )
    }
    const repo = new ReturnReadTypeormRepository(
      returnRepo as never,
      productRepo as never
    )
    expect(await repo.returnsValueMadeByResellerId(resellerId, params)).toBe(
      '230.50'
    )
    expect(returnQb.where).toHaveBeenCalledWith(
      'return.reseller_id = :resellerId',
      { resellerId }
    )
  })

  it('devolve 0.00 quando a revendedora não devolveu nada no período', async () => {
    const returnRepo = { createQueryBuilder: jest.fn(() => fluent([])) }
    const productRepo = { createQueryBuilder: jest.fn() }
    const repo = new ReturnReadTypeormRepository(
      returnRepo as never,
      productRepo as never
    )
    expect(await repo.returnsValueMadeByResellerId(resellerId, params)).toBe(
      '0.00'
    )
    expect(productRepo.createQueryBuilder).not.toHaveBeenCalled()
  })

  it('ignora limit/page: o valor cobre o período todo', async () => {
    const returnQb = fluent([{ productIds: ['a'] }])
    const repo = new ReturnReadTypeormRepository(
      { createQueryBuilder: jest.fn(() => returnQb) } as never,
      {
        createQueryBuilder: jest.fn(() => fluent([{ salePrice: '10.00' }]))
      } as never
    )
    await repo.returnsValueMadeByResellerId(resellerId, {
      ...params,
      limit: 10,
      page: 2
    } as never)
    expect(returnQb.take).not.toHaveBeenCalled()
    expect(returnQb.skip).not.toHaveBeenCalled()
  })
})
