import 'reflect-metadata'
import { GetLeadKpiSummaryUseCase } from '@/modules/kpi/admin/application/use-cases/lead/get-lead-kpi-summary-kpi.use-case'
import { GetLeadsByResellerUseCase } from '@/modules/kpi/admin/application/use-cases/lead/get-leads-by-reseller-kpi.use-case'
import { AdminLeadKpiController } from '@/modules/kpi/admin/presentation/lead-kpi.controller'
import { Role } from '@/modules/user/domain/enums/user-role.enum'
import { CaslAbilityFactory } from '@/shared/infra/auth/casl/casl-ability.factory'
import { AdminKpiCaslRule } from '@/shared/infra/auth/casl/rules/admin-kpi.rules'
import { AdminKpiControllerGuard } from '@/shared/infra/auth/guards/admin-kpi-controller.guard'
import { JwtAuthGuard } from '@/shared/infra/auth/guards/jwt-auth.guard'
import { makeUser } from '../helpers/stock-fixtures'

describe('KPIs de leads (admin)', () => {
  it('os casos de uso delegam ao repositório com o período', async () => {
    const repo = {
      summary: jest.fn().mockResolvedValue({ totalLeads: 3 }),
      byReseller: jest.fn().mockResolvedValue([])
    }
    const period = {
      start: new Date('2026-01-01'),
      end: new Date('2026-02-01')
    }
    await expect(
      new GetLeadKpiSummaryUseCase(repo as never).execute(period)
    ).resolves.toEqual({ totalLeads: 3 })
    await expect(
      new GetLeadsByResellerUseCase(repo as never).execute(period)
    ).resolves.toEqual([])
    expect(repo.summary).toHaveBeenCalledWith(period)
    expect(repo.byReseller).toHaveBeenCalledWith(period)
  })

  it('o controller exige JWT e a regra admin-kpi (revendedora e assistente barradas)', () => {
    const guards: unknown[] =
      Reflect.getMetadata('__guards__', AdminLeadKpiController) ?? []
    expect(guards).toEqual([JwtAuthGuard, AdminKpiControllerGuard])

    const guard = new AdminKpiControllerGuard(
      new CaslAbilityFactory([new AdminKpiCaslRule()])
    )
    const run = (role: Role) =>
      guard.canActivate({
        switchToHttp: () => ({ getRequest: () => ({ user: makeUser(role) }) })
      } as never)
    expect(run(Role.ADMIN)).toBe(true)
    expect(() => run(Role.RESELLER)).toThrow()
    expect(() => run(Role.ASSISTANT)).toThrow()
  })
})
