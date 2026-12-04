import { GetStaleProductsCountUseCase } from '@/modules/kpi/reseller/application/use-cases/product/get-stale-products-count.use-case'

describe('GetStaleProductsCountUseCase', () => {
  it('delega ao repositório com a revendedora e o limite de dias', async () => {
    const repo = { staleProductsCount: jest.fn().mockResolvedValue(7) }
    const useCase = new GetStaleProductsCountUseCase(repo as never)
    const id = '00000000-0000-0000-0000-000000000001'
    expect(await useCase.execute(id, 30)).toBe(7)
    expect(repo.staleProductsCount).toHaveBeenCalledWith(id, 30)
  })
})
