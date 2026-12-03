import { randomUUID, UUID } from 'crypto'
import { BadRequestException, ConflictException } from '@nestjs/common'
import { CreateReturnUseCase } from '@/modules/return/application/use-cases/create-return.use-case'
import { UpdateReturnUseCase } from '@/modules/return/application/use-cases/update-return.use-case'
import { DeleteReturnUseCase } from '@/modules/return/application/use-cases/delete-return.use-case'
import { UpdateReturnStatusUseCase } from '@/modules/return/application/use-cases/update-return-status.use-case'
import { Return } from '@/modules/return/domain/entities/return.entity'
import { ReturnStatus } from '@/modules/return/domain/enums/return-status.enum'
import { ProductStatus } from '@/modules/product/domain/enums/product-status.enum'
import { ReturnTypeOrmEntity } from '@/shared/infra/persistence/typeorm/return/return.typeorm.entity'
import { makeWorld } from '../helpers/stock-fixtures'

function repoFor(world: ReturnType<typeof makeWorld>) {
  return {
    create: jest.fn(async (r: Return) => r),
    update: jest.fn(async (r: Return) => r),
    delete: jest.fn(async () => undefined),
    updateStatus: jest.fn(async (id: UUID, status: ReturnStatus) => ({
      id,
      status
    })),
    findById: jest.fn(async (id: UUID) => {
      const row = world.manager
        .rows(ReturnTypeOrmEntity)
        .find((r) => r.id === id)
      return row
        ? new Return(
            row.id,
            row.resellerId,
            row.productIds,
            row.status,
            new Date()
          )
        : null
    })
  }
}

function seedReturn(
  world: ReturnType<typeof makeWorld>,
  resellerId: UUID,
  productIds: UUID[],
  status = ReturnStatus.PENDING
) {
  const id = randomUUID() as UUID
  world.manager.seed(ReturnTypeOrmEntity, [
    { id, resellerId, productIds, status, createdAt: new Date() }
  ])
  return id
}

describe('Devoluções (regra 3)', () => {
  describe('criar', () => {
    it('aceita peças ASSIGNED do inventário da revendedora (usa o id do usuário)', async () => {
      const world = makeWorld()
      const p = world.addProduct(
        'LT-001',
        ProductStatus.ASSIGNED,
        world.resellerA
      )
      const repo = repoFor(world)

      await new CreateReturnUseCase(
        repo as never,
        world.dataSource as never
      ).execute(
        { items: [p.id], resellerId: world.resellerB.id },
        world.resellerA
      )

      expect(repo.create).toHaveBeenCalledWith(
        expect.objectContaining({
          resellerId: world.resellerA.id,
          productIds: [p.id]
        })
      )
    })

    it('recusa peça que não existe', async () => {
      const world = makeWorld()
      const repo = repoFor(world)

      await expect(
        new CreateReturnUseCase(
          repo as never,
          world.dataSource as never
        ).execute({ items: [randomUUID() as UUID] } as never, world.resellerA)
      ).rejects.toThrow(BadRequestException)
      expect(repo.create).not.toHaveBeenCalled()
    })

    it('recusa peça do inventário de outra revendedora, citando o número de série', async () => {
      const world = makeWorld()
      const p = world.addProduct(
        'LT-009',
        ProductStatus.ASSIGNED,
        world.resellerB
      )
      const repo = repoFor(world)

      await expect(
        new CreateReturnUseCase(
          repo as never,
          world.dataSource as never
        ).execute({ items: [p.id] } as never, world.resellerA)
      ).rejects.toThrow('A peça LT-009 não está no estoque desta revendedora.')
    })

    it('recusa peça que não está ASSIGNED (ex.: já vendida)', async () => {
      const world = makeWorld()
      const p = world.addProduct('LT-010', ProductStatus.SOLD, world.resellerA)
      const repo = repoFor(world)

      await expect(
        new CreateReturnUseCase(
          repo as never,
          world.dataSource as never
        ).execute({ items: [p.id] } as never, world.resellerA)
      ).rejects.toThrow(ConflictException)
    })

    it('recusa itens duplicados', async () => {
      const world = makeWorld()
      const p = world.addProduct(
        'LT-011',
        ProductStatus.ASSIGNED,
        world.resellerA
      )
      const repo = repoFor(world)

      await expect(
        new CreateReturnUseCase(
          repo as never,
          world.dataSource as never
        ).execute({ items: [p.id, p.id] } as never, world.resellerA)
      ).rejects.toThrow('mais de uma vez')
    })

    it('admin precisa informar a revendedora', async () => {
      const world = makeWorld()
      const repo = repoFor(world)

      await expect(
        new CreateReturnUseCase(
          repo as never,
          world.dataSource as never
        ).execute({ items: [randomUUID() as UUID] } as never, world.admin)
      ).rejects.toThrow('Informe a revendedora')
    })
  })

  describe('RETURNED', () => {
    it('devolve peças ao estoque central e tira do inventário, atomicamente', async () => {
      const world = makeWorld()
      const p1 = world.addProduct(
        'LT-001',
        ProductStatus.ASSIGNED,
        world.resellerA
      )
      const p2 = world.addProduct(
        'LT-002',
        ProductStatus.ASSIGNED,
        world.resellerA
      )
      const returnId = seedReturn(
        world,
        world.resellerA.id,
        [p1.id],
        ReturnStatus.APPROVED
      )
      const repo = repoFor(world)

      await new UpdateReturnStatusUseCase(
        repo as never,
        world.dataSource as never
      ).execute(returnId, ReturnStatus.RETURNED, world.admin)

      expect(world.statusOf(p1.id)).toBe(ProductStatus.IN_STOCK)
      expect(world.statusOf(p2.id)).toBe(ProductStatus.ASSIGNED)
      expect(world.inventoryIds(world.resellerA)).toEqual([p2.id])
      expect(
        world.manager.rows(ReturnTypeOrmEntity).find((r) => r.id === returnId)
          ?.status
      ).toBe(ReturnStatus.RETURNED)
    })

    it('se uma peça deixou de estar no inventário nada é alterado', async () => {
      const world = makeWorld()
      const p1 = world.addProduct(
        'LT-001',
        ProductStatus.ASSIGNED,
        world.resellerA
      )
      const p2 = world.addProduct(
        'LT-002',
        ProductStatus.ASSIGNED,
        world.resellerB
      )
      const returnId = seedReturn(
        world,
        world.resellerA.id,
        [p1.id, p2.id],
        ReturnStatus.APPROVED
      )

      await expect(
        new UpdateReturnStatusUseCase(
          repoFor(world) as never,
          world.dataSource as never
        ).execute(returnId, ReturnStatus.RETURNED, world.admin)
      ).rejects.toThrow('A peça LT-002 não está no estoque desta revendedora.')

      expect(world.statusOf(p1.id)).toBe(ProductStatus.ASSIGNED)
      expect(world.inventoryIds(world.resellerA)).toEqual([p1.id])
    })

    it('não pula etapas (PENDING -> RETURNED)', async () => {
      const world = makeWorld()
      const p1 = world.addProduct(
        'LT-001',
        ProductStatus.ASSIGNED,
        world.resellerA
      )
      const returnId = seedReturn(world, world.resellerA.id, [p1.id])

      await expect(
        new UpdateReturnStatusUseCase(
          repoFor(world) as never,
          world.dataSource as never
        ).execute(returnId, ReturnStatus.RETURNED, world.admin)
      ).rejects.toThrow(BadRequestException)
      expect(world.statusOf(p1.id)).toBe(ProductStatus.ASSIGNED)
    })
  })

  describe('editar e excluir só em PENDING', () => {
    it('não exclui devolução aprovada', async () => {
      const world = makeWorld()
      const returnId = seedReturn(
        world,
        world.resellerA.id,
        [],
        ReturnStatus.APPROVED
      )
      const repo = repoFor(world)

      await expect(
        new DeleteReturnUseCase(repo as never).execute(returnId)
      ).rejects.toThrow('Apenas devoluções pendentes')
      expect(repo.delete).not.toHaveBeenCalled()
    })

    it('exclui devolução pendente', async () => {
      const world = makeWorld()
      const returnId = seedReturn(world, world.resellerA.id, [])
      const repo = repoFor(world)

      await new DeleteReturnUseCase(repo as never).execute(returnId)
      expect(repo.delete).toHaveBeenCalledWith(returnId)
    })

    it('não edita devolução que não está pendente', async () => {
      const world = makeWorld()
      const returnId = seedReturn(
        world,
        world.resellerA.id,
        [],
        ReturnStatus.RETURNED
      )

      await expect(
        new UpdateReturnUseCase(
          repoFor(world) as never,
          world.dataSource as never
        ).execute(returnId, { items: [] })
      ).rejects.toThrow('Apenas devoluções pendentes')
    })

    it('revalida os itens ao editar', async () => {
      const world = makeWorld()
      const mine = world.addProduct(
        'LT-001',
        ProductStatus.ASSIGNED,
        world.resellerA
      )
      const foreign = world.addProduct(
        'LT-002',
        ProductStatus.ASSIGNED,
        world.resellerB
      )
      const returnId = seedReturn(world, world.resellerA.id, [mine.id])
      const repo = repoFor(world)
      const useCase = new UpdateReturnUseCase(
        repo as never,
        world.dataSource as never
      )

      await expect(
        useCase.execute(returnId, { items: [foreign.id] })
      ).rejects.toThrow(ConflictException)
      expect(repo.update).not.toHaveBeenCalled()

      await useCase.execute(returnId, { items: [mine.id] })
      expect(repo.update).toHaveBeenCalled()
    })
  })
})
