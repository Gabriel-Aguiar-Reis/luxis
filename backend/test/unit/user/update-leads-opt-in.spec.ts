import { plainToInstance } from 'class-transformer'
import { validate } from 'class-validator'
import { ForbiddenException } from '@nestjs/common'
import { UpdateLeadsOptInDto } from '@/modules/user/application/dtos/update-leads-opt-in.dto'
import { UpdateLeadsOptInUseCase } from '@/modules/user/application/use-cases/update-leads-opt-in.use-case'
import { Role } from '@/modules/user/domain/enums/user-role.enum'
import { makeDomainUser } from './user-fixtures'

describe('UpdateLeadsOptInUseCase', () => {
  const payloadOf = (u: ReturnType<typeof makeDomainUser>) => ({
    id: u.id,
    email: 'x@luxis.test',
    role: u.role,
    status: u.status,
    name: 'x'
  })

  const build = (user = makeDomainUser(Role.RESELLER)) => {
    const repo = {
      findById: jest.fn().mockResolvedValue(user),
      updateLeadsOptIn: jest.fn().mockImplementation(async (_id, enabled) => {
        user.leadsOptIn = enabled
        return user
      })
    }
    return { user, repo, useCase: new UpdateLeadsOptInUseCase(repo as never) }
  }

  it('revendedora com coordenadas liga e vê hasLocation true', async () => {
    const { user, useCase, repo } = build(
      makeDomainUser(Role.RESELLER, { lat: -23.55, lng: -46.63 })
    )
    await expect(
      useCase.execute({ enabled: true }, payloadOf(user))
    ).resolves.toEqual({ leadsOptIn: true, hasLocation: true })
    expect(repo.updateLeadsOptIn).toHaveBeenCalledWith(user.id, true)
  })

  it('sem coordenadas é permitido, mas avisa com hasLocation false', async () => {
    const { user, useCase } = build()
    await expect(
      useCase.execute({ enabled: true }, payloadOf(user))
    ).resolves.toEqual({ leadsOptIn: true, hasLocation: false })
  })

  it('desligar funciona', async () => {
    const { user, useCase } = build(
      makeDomainUser(Role.RESELLER, { leadsOptIn: true })
    )
    await expect(
      useCase.execute({ enabled: false }, payloadOf(user))
    ).resolves.toMatchObject({ leadsOptIn: false })
  })

  it.each([Role.ADMIN, Role.ASSISTANT, Role.UNASSIGNED])(
    '%s não pode (só RESELLER)',
    async (role) => {
      const { user, useCase, repo } = build(makeDomainUser(role))
      await expect(
        useCase.execute({ enabled: true }, payloadOf(user))
      ).rejects.toThrow(ForbiddenException)
      expect(repo.updateLeadsOptIn).not.toHaveBeenCalled()
    }
  )

  it('o DTO exige booleano', async () => {
    const check = async (v: unknown) =>
      (await validate(plainToInstance(UpdateLeadsOptInDto, { enabled: v })))
        .length
    expect(await check(true)).toBe(0)
    expect(await check('true')).toBeGreaterThan(0)
    expect(await check(undefined)).toBeGreaterThan(0)
  })
})
