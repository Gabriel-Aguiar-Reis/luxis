import { ForbiddenException } from '@nestjs/common'
import { GetProductsSummaryUseCase } from '@/modules/product/application/use-cases/get-products-summary.use-case'
import { Role } from '@/modules/user/domain/enums/user-role.enum'
import { UserPayload } from '@/shared/infra/auth/interfaces/user-payload.interface'

const userOf = (role: Role) =>
  ({ id: 'u-1', email: 'u@luxis.dev', role }) as unknown as UserPayload

function setup(inventory: { products: string[] } | null = null) {
  const rows = [
    {
      modelId: 'm1',
      status: 'IN_STOCK',
      count: 2,
      totalCost: '10.00',
      totalSalePrice: '30.00'
    }
  ]
  const repo = { summarize: jest.fn().mockResolvedValue(rows) }
  const inventoryService = {
    getInventory: jest.fn().mockResolvedValue(inventory)
  }
  const useCase = new GetProductsSummaryUseCase(
    repo as never,
    inventoryService as never
  )
  return { useCase, repo, inventoryService, rows }
}

describe('GetProductsSummaryUseCase', () => {
  it('admin e assistente resumem todas as peças, sem escopo', async () => {
    for (const role of [Role.ADMIN, Role.ASSISTANT]) {
      const { useCase, repo, rows } = setup()
      expect(await useCase.execute(userOf(role))).toBe(rows)
      expect(repo.summarize).toHaveBeenCalledWith()
    }
  })

  it('revendedora resume só as peças do próprio estoque', async () => {
    const { useCase, repo } = setup({ products: ['p1', 'p2'] })
    await useCase.execute(userOf(Role.RESELLER))
    expect(repo.summarize).toHaveBeenCalledWith(['p1', 'p2'])
  })

  it('revendedora sem estoque resume um escopo vazio (nunca o universo todo)', async () => {
    const { useCase, repo } = setup(null)
    await useCase.execute(userOf(Role.RESELLER))
    expect(repo.summarize).toHaveBeenCalledWith([])
  })

  it('perfil sem papel não consulta', async () => {
    const { useCase } = setup()
    await expect(
      useCase.execute(userOf(Role.UNASSIGNED))
    ).rejects.toBeInstanceOf(ForbiddenException)
  })
})
