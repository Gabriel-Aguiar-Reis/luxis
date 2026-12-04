import { randomUUID, UUID } from 'crypto'
import {
  BadRequestException,
  ConflictException,
  ForbiddenException
} from '@nestjs/common'
import { CreateReturnUseCase } from '@/modules/return/application/use-cases/create-return.use-case'
import { DecideReturnItemsUseCase } from '@/modules/return/application/use-cases/decide-return-items.use-case'
import { ItemStatus } from '@/shared/domain/item-decision'
import { ReturnItemTypeOrmEntity } from '@/shared/infra/persistence/typeorm/return/return-item.typeorm.entity'
import { makeUser } from '../helpers/stock-fixtures'
import { Role } from '@/modules/user/domain/enums/user-role.enum'
import { DeleteReturnUseCase } from '@/modules/return/application/use-cases/delete-return.use-case'
import { UpdateReturnStatusUseCase } from '@/modules/return/application/use-cases/update-return-status.use-case'
import {
  Return,
  ReturnItem
} from '@/modules/return/domain/entities/return.entity'
import { ReturnStatus } from '@/modules/return/domain/enums/return-status.enum'
import { ProductStatus } from '@/modules/product/domain/enums/product-status.enum'
import { ReturnTypeOrmEntity } from '@/shared/infra/persistence/typeorm/return/return.typeorm.entity'
import { makeWorld } from '../helpers/stock-fixtures'

function itemsOf(world: ReturnType<typeof makeWorld>, id: UUID) {
  return world.manager
    .rows(ReturnItemTypeOrmEntity)
    .filter((item) => item.returnId === id)
}

function repoFor(world: ReturnType<typeof makeWorld>) {
  return {
    create: jest.fn(async (r: Return) => r),
    delete: jest.fn(async () => undefined),
    findById: jest.fn(async (id: UUID) => {
      const row = world.manager
        .rows(ReturnTypeOrmEntity)
        .find((r) => r.id === id)
      return row
        ? new Return(
            row.id,
            row.resellerId,
            itemsOf(world, id).map(
              (item) => new ReturnItem(item.productId, item.status)
            ),
            row.status,
            new Date()
          )
        : null
    })
  }
}

function decider(world: ReturnType<typeof makeWorld>) {
  return new DecideReturnItemsUseCase(world.dataSource as never)
}

function updater(world: ReturnType<typeof makeWorld>) {
  return new UpdateReturnStatusUseCase(
    world.dataSource as never,
    decider(world)
  )
}

/** Registro com peças; o status das peças acompanha o do registro. */
function seedReturn(
  world: ReturnType<typeof makeWorld>,
  resellerId: UUID,
  productIds: UUID[],
  status = ReturnStatus.PENDING
) {
  const id = randomUUID() as UUID
  const itemStatus =
    status === ReturnStatus.APPROVED
      ? ItemStatus.ACCEPTED
      : status === ReturnStatus.RETURNED
        ? ItemStatus.DONE
        : ItemStatus.PENDING
  world.manager.seed(ReturnTypeOrmEntity, [
    { id, resellerId, productIds, status, createdAt: new Date() }
  ])
  world.manager.seed(
    ReturnItemTypeOrmEntity,
    productIds.map((productId) => ({
      returnId: id,
      productId,
      status: itemStatus,
      reason: null,
      decidedBy: null,
      decidedAt: null
    }))
  )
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
      await updater(world).execute(returnId, ReturnStatus.RETURNED, world.admin)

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
        updater(world).execute(returnId, ReturnStatus.RETURNED, world.admin)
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
        updater(world).execute(returnId, ReturnStatus.RETURNED, world.admin)
      ).rejects.toThrow(BadRequestException)
      expect(world.statusOf(p1.id)).toBe(ProductStatus.ASSIGNED)
    })
  })

  describe('excluir só em PENDING', () => {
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
  })

  describe('várias peças, decisão por peça', () => {
    const setup = () => {
      const world = makeWorld()
      const [p1, p2, p3] = ['LT-1', 'LT-2', 'LT-3'].map((serial) =>
        world.addProduct(serial, ProductStatus.ASSIGNED, world.resellerA)
      )
      const id = seedReturn(world, world.resellerA.id, [p1.id, p2.id, p3.id])
      const status = () =>
        world.manager.rows(ReturnTypeOrmEntity).find((r) => r.id === id)!.status
      return { world, p1, p2, p3, id, status }
    }

    it('admin aceita duas e recusa uma: parcialmente aceita; concluir devolve só as aceitas', async () => {
      const { world, p1, p2, p3, id, status } = setup()
      await decider(world).execute(
        id,
        [
          { productId: p1.id, status: ItemStatus.ACCEPTED },
          { productId: p2.id, status: ItemStatus.ACCEPTED },
          {
            productId: p3.id,
            status: ItemStatus.REJECTED,
            reason: 'sem defeito'
          }
        ],
        world.admin
      )
      expect(status()).toBe(ReturnStatus.PARTIALLY_ACCEPTED)

      await updater(world).execute(id, ReturnStatus.RETURNED, world.admin)
      expect(status()).toBe(ReturnStatus.RETURNED)
      expect(world.statusOf(p1.id)).toBe(ProductStatus.IN_STOCK)
      expect(world.statusOf(p2.id)).toBe(ProductStatus.IN_STOCK)
      expect(world.statusOf(p3.id)).toBe(ProductStatus.ASSIGNED)
      expect(world.inventoryIds(world.resellerA)).toEqual([p3.id])
    })

    it('aceitar tudo deixa a devolução aceita; todas recusadas = recusada', async () => {
      const { world, id, status } = setup()
      await updater(world).execute(id, ReturnStatus.APPROVED, world.admin)
      expect(status()).toBe(ReturnStatus.APPROVED)

      const other = setup()
      await updater(other.world).execute(
        other.id,
        ReturnStatus.REJECTED,
        other.world.admin
      )
      expect(other.status()).toBe(ReturnStatus.REJECTED)
    })

    it('não conclui com peça pendente', async () => {
      const { world, p1, id } = setup()
      await decider(world).execute(
        id,
        [{ productId: p1.id, status: ItemStatus.ACCEPTED }],
        world.admin
      )
      await expect(
        updater(world).execute(id, ReturnStatus.RETURNED, world.admin)
      ).rejects.toThrow('Aceite ou recuse todas as peças')
    })

    it('revendedora só cancela, e só a própria devolução', async () => {
      const { world, p1, id, status } = setup()
      await expect(
        decider(world).execute(
          id,
          [{ productId: p1.id, status: ItemStatus.ACCEPTED }],
          world.resellerA
        )
      ).rejects.toThrow(ForbiddenException)
      await expect(
        decider(world).executeForAll(
          id,
          ItemStatus.CANCELLED,
          makeUser(Role.RESELLER)
        )
      ).rejects.toThrow(ForbiddenException)

      await decider(world).execute(
        id,
        [{ productId: p1.id, status: ItemStatus.CANCELLED }],
        world.resellerA
      )
      expect(status()).toBe(ReturnStatus.PENDING)
      await decider(world).executeForAll(
        id,
        ItemStatus.CANCELLED,
        world.resellerA
      )
      expect(status()).toBe(ReturnStatus.CANCELLED)
    })

    it('peça recusada é definitiva e devolução concluída não cancela', async () => {
      const { world, p1, id } = setup()
      await decider(world).execute(
        id,
        [{ productId: p1.id, status: ItemStatus.REJECTED }],
        world.admin
      )
      await expect(
        decider(world).execute(
          id,
          [{ productId: p1.id, status: ItemStatus.ACCEPTED }],
          world.admin
        )
      ).rejects.toThrow(BadRequestException)

      const done = seedReturn(
        world,
        world.resellerA.id,
        [p1.id],
        ReturnStatus.RETURNED
      )
      await expect(
        decider(world).executeForAll(done, ItemStatus.CANCELLED, world.admin)
      ).rejects.toThrow('não pode mudar')
    })
  })
})
