import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException
} from '@nestjs/common'
import { ReturnContestationsService } from '@/modules/return/application/services/return-contestations.service'
import { Role } from '@/modules/user/domain/enums/user-role.enum'
import { UserPayload } from '@/shared/infra/auth/interfaces/user-payload.interface'

const RET = '11111111-1111-4111-8111-111111111111' as never
const CON = '22222222-2222-4222-8222-222222222222' as never

const reseller = { id: 'res-1', role: Role.RESELLER } as unknown as UserPayload
const other = { id: 'res-2', role: Role.RESELLER } as unknown as UserPayload
const admin = { id: 'adm-1', role: Role.ADMIN } as unknown as UserPayload
const assistant = {
  id: 'ast-1',
  role: Role.ASSISTANT
} as unknown as UserPayload

function setup(opts?: {
  returnRow?: object | null
  open?: boolean
  contestation?: object | null
}) {
  const saved: Record<string, unknown>[] = []
  const repo = {
    exists: jest.fn().mockResolvedValue(opts?.open ?? false),
    create: jest.fn((x) => ({ id: CON, createdAt: new Date(), ...x })),
    save: jest.fn(async (x) => {
      saved.push(x)
      return x
    }),
    findOne: jest.fn().mockResolvedValue(opts?.contestation ?? null),
    find: jest.fn().mockResolvedValue([])
  }
  const returns = {
    findOne: jest
      .fn()
      .mockResolvedValue(
        opts?.returnRow === undefined
          ? { id: RET, resellerId: 'res-1', status: 'RETURNED' }
          : opts.returnRow
      )
  }
  const qb = {
    where: jest.fn().mockReturnThis(),
    getMany: jest
      .fn()
      .mockResolvedValue([{ id: 'res-1', name: 'Marina', surname: 'Couto' }])
  }
  const users = { createQueryBuilder: jest.fn(() => qb) }
  const service = new ReturnContestationsService(
    repo as never,
    returns as never,
    users as never
  )
  return { service, repo, saved }
}

describe('ReturnContestationsService', () => {
  describe('create', () => {
    it('a dona da devolução feita registra a contestação em aberto', async () => {
      const { service, saved } = setup()
      const dto = await service.create(RET, '  Veio a peça errada ', reseller)
      expect(dto.status).toBe('OPEN')
      expect(dto.reason).toBe('Veio a peça errada')
      expect(dto.resellerName).toBe('Marina Couto')
      expect(saved).toHaveLength(1)
    })

    it('admin não contesta (só a revendedora da devolução)', async () => {
      const { service } = setup()
      await expect(service.create(RET, 'motivo', admin)).rejects.toBeInstanceOf(
        ForbiddenException
      )
    })

    it('outra revendedora não contesta a devolução alheia', async () => {
      const { service } = setup()
      await expect(service.create(RET, 'motivo', other)).rejects.toBeInstanceOf(
        ForbiddenException
      )
    })

    it('devolução inexistente → 404', async () => {
      const { service } = setup({ returnRow: null })
      await expect(
        service.create(RET, 'motivo', reseller)
      ).rejects.toBeInstanceOf(NotFoundException)
    })

    it('devolução ainda não feita não pode ser contestada', async () => {
      const { service } = setup({
        returnRow: { id: RET, resellerId: 'res-1', status: 'PENDING' }
      })
      await expect(
        service.create(RET, 'motivo', reseller)
      ).rejects.toBeInstanceOf(BadRequestException)
    })

    it('motivo vazio (só espaços) é recusado', async () => {
      const { service } = setup()
      await expect(service.create(RET, '   ', reseller)).rejects.toBeInstanceOf(
        BadRequestException
      )
    })

    it('já existindo uma aberta, não abre outra', async () => {
      const { service } = setup({ open: true })
      await expect(
        service.create(RET, 'motivo', reseller)
      ).rejects.toBeInstanceOf(ConflictException)
    })
  })

  describe('resolve', () => {
    const open = () => ({
      id: CON,
      returnId: RET,
      resellerId: 'res-1',
      reason: 'x',
      status: 'OPEN',
      createdAt: new Date(),
      resolvedAt: null,
      resolvedBy: null,
      resolutionNote: null
    })

    it('admin resolve e registra quem, quando e a nota', async () => {
      const { service, saved } = setup({ contestation: open() })
      const dto = await service.resolve(CON, ' Reenviada ', admin)
      expect(dto.status).toBe('RESOLVED')
      expect(dto.resolutionNote).toBe('Reenviada')
      expect(saved[0].resolvedBy).toBe('adm-1')
      expect(saved[0].resolvedAt).toBeInstanceOf(Date)
    })

    it('assistente e revendedora não resolvem', async () => {
      const { service } = setup({ contestation: open() })
      await expect(
        service.resolve(CON, undefined, assistant)
      ).rejects.toBeInstanceOf(ForbiddenException)
      await expect(
        service.resolve(CON, undefined, reseller)
      ).rejects.toBeInstanceOf(ForbiddenException)
    })

    it('já resolvida → 409 e inexistente → 404', async () => {
      const done = setup({ contestation: { ...open(), status: 'RESOLVED' } })
      await expect(
        done.service.resolve(CON, undefined, admin)
      ).rejects.toBeInstanceOf(ConflictException)
      const none = setup({ contestation: null })
      await expect(
        none.service.resolve(CON, undefined, admin)
      ).rejects.toBeInstanceOf(NotFoundException)
    })
  })

  describe('list', () => {
    it('revendedora só enxerga as próprias; equipe vê todas', async () => {
      const mine = setup()
      await mine.service.list(reseller)
      expect(mine.repo.find.mock.calls[0][0].where).toEqual({
        resellerId: 'res-1'
      })
      const all = setup()
      await all.service.list(admin, 'OPEN')
      expect(all.repo.find.mock.calls[0][0].where).toEqual({ status: 'OPEN' })
    })

    it('perfil sem papel não lista', async () => {
      const { service } = setup()
      await expect(
        service.list({
          id: 'x',
          role: Role.UNASSIGNED
        } as unknown as UserPayload)
      ).rejects.toBeInstanceOf(ForbiddenException)
    })
  })
})
