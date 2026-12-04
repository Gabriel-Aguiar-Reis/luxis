import { plainToInstance } from 'class-transformer'
import { validate } from 'class-validator'
import { GetBatchPageUseCase } from '@/modules/batch/application/use-cases/get-batch-page.use-case'
import { BatchPageQueryDto } from '@/modules/batch/application/dtos/batch-page-query.dto'

function setup(items: unknown[] = [{ id: 'b1' }], total = 1) {
  const repo = { findPage: jest.fn().mockResolvedValue({ items, total }) }
  const enriched = [{ id: 'b1', items: [] }]
  const getAll = { enrich: jest.fn().mockResolvedValue(enriched) }
  const useCase = new GetBatchPageUseCase(repo as never, getAll as never)
  return { useCase, repo, getAll, enriched }
}

describe('GetBatchPageUseCase', () => {
  it('pagina no repositório e monta os DTOs só da página', async () => {
    const { useCase, repo, getAll, enriched } = setup()
    const query = { page: 3, limit: 10, search: 'ouro' } as BatchPageQueryDto
    const result = await useCase.execute(query)
    expect(repo.findPage).toHaveBeenCalledWith(query)
    expect(getAll.enrich).toHaveBeenCalledWith([{ id: 'b1' }])
    expect(result).toEqual({ items: enriched, total: 1, page: 3, limit: 10 })
  })

  it('sem page/limit usa 1 e 50', async () => {
    const { useCase } = setup()
    const result = await useCase.execute({} as BatchPageQueryDto)
    expect(result.page).toBe(1)
    expect(result.limit).toBe(50)
  })
})

describe('BatchPageQueryDto', () => {
  const check = (plain: object) =>
    validate(plainToInstance(BatchPageQueryDto, plain))

  it('aceita campos de ordenação conhecidos e recusa os demais', async () => {
    expect(await check({ sort: 'totalCost:desc' })).toHaveLength(0)
    expect(await check({ sort: 'arrivalDate:asc' })).toHaveLength(0)
    expect(await check({ sort: 'id; drop table:asc' })).not.toHaveLength(0)
  })

  it('limita o tamanho da página a 200', async () => {
    expect(await check({ limit: '200' })).toHaveLength(0)
    expect(await check({ limit: '201' })).not.toHaveLength(0)
  })
})
