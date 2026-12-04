import { GetBatchSummaryUseCase } from '@/modules/batch/application/use-cases/get-batch-summary.use-case'

describe('GetBatchSummaryUseCase', () => {
  it('devolve os lotes sem peças direto do repositório', async () => {
    const rows = [
      {
        id: 'b1',
        arrivalDate: new Date('2026-11-13'),
        supplierId: 's1',
        supplierName: 'Atelier',
        totalItems: 16,
        totalCost: '768.00',
        modelCount: 3
      }
    ]
    const repo = { findSummaries: jest.fn().mockResolvedValue(rows) }
    const useCase = new GetBatchSummaryUseCase(repo as never)
    expect(await useCase.execute()).toBe(rows)
    expect(repo.findSummaries).toHaveBeenCalledTimes(1)
  })
})
