import { randomUUID, UUID } from 'crypto'
import {
  BadRequestException,
  ConflictException,
  ForbiddenException
} from '@nestjs/common'
import { CreateOwnershipTransferUseCase } from '@/modules/ownership-transfer/application/use-cases/create-ownership-transfer.use-case'
import { DecideOwnershipTransferItemsUseCase } from '@/modules/ownership-transfer/application/use-cases/decide-ownership-transfer-items.use-case'
import { ItemStatus } from '@/shared/domain/item-decision'
import { TransferItemTypeOrmEntity } from '@/shared/infra/persistence/typeorm/ownership-transfer/transfer-item.typeorm.entity'
import { DeleteOwnershipTransferUseCase } from '@/modules/ownership-transfer/application/use-cases/delete-ownership-transfer.use-case'
import { UpdateStatusOwnershipTransferUseCase } from '@/modules/ownership-transfer/application/use-cases/update-status-ownership-transfer.use-case'
import { GetOneOwnershipTransferUseCase } from '@/modules/ownership-transfer/application/use-cases/get-one-ownership-transfer.use-case'
import {
  OwnershipTransfer,
  TransferItem
} from '@/modules/ownership-transfer/domain/entities/ownership-transfer.entity'
import { OwnershipTransferStatus } from '@/modules/ownership-transfer/domain/enums/ownership-transfer-status.enum'
import { ProductStatus } from '@/modules/product/domain/enums/product-status.enum'
import { InventoryService } from '@/modules/inventory/application/services/inventory.service'
import { Inventory } from '@/modules/inventory/domain/entities/inventory.entity'
import { OwnershipTransferCaslRule } from '@/shared/infra/auth/casl/rules/ownership-transfer.rules'
import { CaslAbilityFactory } from '@/shared/infra/auth/casl/casl-ability.factory'
import { Actions } from '@/shared/infra/auth/enums/actions.enum'
import { OwnershipTransferTypeOrmEntity } from '@/shared/infra/persistence/typeorm/ownership-transfer/ownership-transfer.typeorm.entity'
import { UserTypeOrmEntity } from '@/shared/infra/persistence/typeorm/user/user.typeorm.entity'
import { makeUser, makeWorld } from '../helpers/stock-fixtures'
import { Role } from '@/modules/user/domain/enums/user-role.enum'

function itemsOf(world: ReturnType<typeof makeWorld>, id: UUID) {
  return world.manager
    .rows(TransferItemTypeOrmEntity)
    .filter((item) => item.transferId === id)
}

function repoFor(world: ReturnType<typeof makeWorld>) {
  return {
    create: jest.fn(async (t: OwnershipTransfer) => t),
    delete: jest.fn(async () => undefined),
    findById: jest.fn(async (id: UUID) => {
      const row = world.manager
        .rows(OwnershipTransferTypeOrmEntity)
        .find((r) => r.id === id)
      return row
        ? new OwnershipTransfer(
            row.id,
            itemsOf(world, id).map(
              (item) => new TransferItem(item.productId, item.status)
            ),
            row.fromResellerId,
            row.toResellerId,
            new Date(),
            row.status
          )
        : null
    })
  }
}

function decider(world: ReturnType<typeof makeWorld>) {
  return new DecideOwnershipTransferItemsUseCase(world.dataSource as never)
}

function updater(world: ReturnType<typeof makeWorld>) {
  return new UpdateStatusOwnershipTransferUseCase(
    world.dataSource as never,
    decider(world)
  )
}

/** Registro com uma ou mais peças; o status das peças acompanha o do registro. */
function seedTransfer(
  world: ReturnType<typeof makeWorld>,
  productIds: UUID | UUID[],
  status = OwnershipTransferStatus.PENDING
) {
  const ids = Array.isArray(productIds) ? productIds : [productIds]
  const id = randomUUID() as UUID
  const itemStatus =
    status === OwnershipTransferStatus.APPROVED
      ? ItemStatus.ACCEPTED
      : status === OwnershipTransferStatus.FINISHED
        ? ItemStatus.DONE
        : ItemStatus.PENDING
  world.manager.seed(OwnershipTransferTypeOrmEntity, [
    {
      id,
      productId: ids[0],
      fromResellerId: world.resellerA.id,
      toResellerId: world.resellerB.id,
      transferDate: new Date(),
      status
    }
  ])
  world.manager.seed(
    TransferItemTypeOrmEntity,
    ids.map((productId) => ({
      transferId: id,
      productId,
      status: itemStatus,
      reason: null,
      decidedBy: null,
      decidedAt: null
    }))
  )
  return id
}

describe('Transferências entre revendedoras (regra 4)', () => {
  describe('criar', () => {
    it('revendedora cria sem informar origem: usa o próprio id', async () => {
      const world = makeWorld()
      const p = world.addProduct(
        'LT-001',
        ProductStatus.ASSIGNED,
        world.resellerA
      )
      const repo = repoFor(world)

      await new CreateOwnershipTransferUseCase(
        repo as never,
        world.dataSource as never
      ).execute(
        { productIds: [p.id], toResellerId: world.resellerB.id },
        world.resellerA
      )

      expect(repo.create).toHaveBeenCalledWith(
        expect.objectContaining({
          fromResellerId: world.resellerA.id,
          toResellerId: world.resellerB.id
        })
      )
    })

    it('revendedora não consegue transferir em nome de outra (origem enviada é ignorada)', async () => {
      const world = makeWorld()
      const p = world.addProduct(
        'LT-001',
        ProductStatus.ASSIGNED,
        world.resellerB
      )
      const repo = repoFor(world)

      await expect(
        new CreateOwnershipTransferUseCase(
          repo as never,
          world.dataSource as never
        ).execute(
          {
            productIds: [p.id],
            fromResellerId: world.resellerB.id,
            toResellerId: world.resellerA.id
          },
          world.resellerA
        )
      ).rejects.toThrow(
        'A revendedora de origem e a de destino não podem ser a mesma.'
      )
      expect(repo.create).not.toHaveBeenCalled()
    })

    it('admin precisa informar a origem', async () => {
      const world = makeWorld()
      const p = world.addProduct(
        'LT-001',
        ProductStatus.ASSIGNED,
        world.resellerA
      )
      await expect(
        new CreateOwnershipTransferUseCase(
          repoFor(world) as never,
          world.dataSource as never
        ).execute(
          { productIds: [p.id], toResellerId: world.resellerB.id },
          world.admin
        )
      ).rejects.toThrow('Informe a revendedora de origem')
    })

    it('recusa origem igual ao destino', async () => {
      const world = makeWorld()
      const p = world.addProduct(
        'LT-001',
        ProductStatus.ASSIGNED,
        world.resellerA
      )
      await expect(
        new CreateOwnershipTransferUseCase(
          repoFor(world) as never,
          world.dataSource as never
        ).execute(
          { productIds: [p.id], toResellerId: world.resellerA.id },
          world.resellerA
        )
      ).rejects.toThrow(BadRequestException)
    })

    it('recusa peça que não está no inventário da origem, citando o número de série', async () => {
      const world = makeWorld()
      const p = world.addProduct(
        'LT-007',
        ProductStatus.ASSIGNED,
        world.resellerB
      )
      await expect(
        new CreateOwnershipTransferUseCase(
          repoFor(world) as never,
          world.dataSource as never
        ).execute(
          { productIds: [p.id], toResellerId: world.resellerB.id },
          world.resellerA
        )
      ).rejects.toThrow('A peça LT-007 não está no estoque desta revendedora.')
    })

    it('recusa peça que não está ASSIGNED', async () => {
      const world = makeWorld()
      const p = world.addProduct('LT-008', ProductStatus.SOLD, world.resellerA)
      await expect(
        new CreateOwnershipTransferUseCase(
          repoFor(world) as never,
          world.dataSource as never
        ).execute(
          { productIds: [p.id], toResellerId: world.resellerB.id },
          world.resellerA
        )
      ).rejects.toThrow(ConflictException)
    })
  })

  describe('FINISHED', () => {
    it('move a peça de um inventário para o outro, mantendo ASSIGNED', async () => {
      const world = makeWorld()
      const p = world.addProduct(
        'LT-001',
        ProductStatus.ASSIGNED,
        world.resellerA
      )
      const id = seedTransfer(world, p.id, OwnershipTransferStatus.APPROVED)

      await updater(world).execute(
        id,
        { status: OwnershipTransferStatus.FINISHED },
        world.admin
      )

      expect(world.inventoryIds(world.resellerA)).toEqual([])
      expect(world.inventoryIds(world.resellerB)).toEqual([p.id])
      expect(world.statusOf(p.id)).toBe(ProductStatus.ASSIGNED)
    })

    it('falha e não altera nada se a origem já não tem a peça', async () => {
      const world = makeWorld()
      const p = world.addProduct('LT-002', ProductStatus.ASSIGNED)
      const id = seedTransfer(world, p.id, OwnershipTransferStatus.APPROVED)

      await expect(
        updater(world).execute(
          id,
          { status: OwnershipTransferStatus.FINISHED },
          world.admin
        )
      ).rejects.toThrow('A peça LT-002 não está no estoque desta revendedora.')
      expect(world.inventoryIds(world.resellerB)).toEqual([])
    })
  })

  describe('excluir só em PENDING', () => {
    it('não exclui transferência finalizada', async () => {
      const world = makeWorld()
      const p = world.addProduct(
        'LT-001',
        ProductStatus.ASSIGNED,
        world.resellerA
      )
      const id = seedTransfer(world, p.id, OwnershipTransferStatus.FINISHED)
      const repo = repoFor(world)
      await expect(
        new DeleteOwnershipTransferUseCase(repo as never).execute(id)
      ).rejects.toThrow('Apenas transferências pendentes')
      expect(repo.delete).not.toHaveBeenCalled()
    })

    it('exclui transferência pendente', async () => {
      const world = makeWorld()
      const p = world.addProduct(
        'LT-001',
        ProductStatus.ASSIGNED,
        world.resellerA
      )
      const id = seedTransfer(world, p.id)
      const repo = repoFor(world)
      await new DeleteOwnershipTransferUseCase(repo as never).execute(id)
      expect(repo.delete).toHaveBeenCalledWith(id)
    })
  })

  describe('leitura pela revendedora (origem OU destino)', () => {
    const build = (world: ReturnType<typeof makeWorld>) =>
      new GetOneOwnershipTransferUseCase(repoFor(world) as never)

    it('origem e destino enxergam; terceira não', async () => {
      const world = makeWorld()
      const p = world.addProduct(
        'LT-001',
        ProductStatus.ASSIGNED,
        world.resellerA
      )
      const id = seedTransfer(world, p.id)
      const outsider = makeUser(Role.RESELLER)

      await expect(
        build(world).execute(id, world.resellerA)
      ).resolves.toBeDefined()
      await expect(
        build(world).execute(id, world.resellerB)
      ).resolves.toBeDefined()
      await expect(build(world).execute(id, outsider)).rejects.toThrow(
        ForbiddenException
      )
    })

    it('regra CASL permite ler quando é origem OU destino', () => {
      const rule = new OwnershipTransferCaslRule()
      const factory = new CaslAbilityFactory([rule])
      const me = makeUser(Role.RESELLER)
      const ability = factory.createForUser(me)
      const other = randomUUID()
      const asFrom = new OwnershipTransfer(
        randomUUID(),
        [new TransferItem(randomUUID() as UUID)],
        me.id,
        other as UUID,
        new Date()
      )
      const asTo = new OwnershipTransfer(
        randomUUID(),
        [new TransferItem(randomUUID() as UUID)],
        other as UUID,
        me.id,
        new Date()
      )
      const unrelated = new OwnershipTransfer(
        randomUUID(),
        [new TransferItem(randomUUID() as UUID)],
        other as UUID,
        randomUUID(),
        new Date()
      )

      expect(ability.can(Actions.Read, asFrom)).toBe(true)
      expect(ability.can(Actions.Read, asTo)).toBe(true)
      expect(ability.can(Actions.Read, unrelated)).toBe(false)
    })
  })

  describe('várias peças, decisão por peça', () => {
    const three = (world: ReturnType<typeof makeWorld>) => {
      const products = ['LT-1', 'LT-2', 'LT-3'].map((serial) =>
        world.addProduct(serial, ProductStatus.ASSIGNED, world.resellerA)
      )
      return products.map((product) => product.id)
    }
    const statusOf = (world: ReturnType<typeof makeWorld>, id: UUID) =>
      world.manager
        .rows(OwnershipTransferTypeOrmEntity)
        .find((r) => r.id === id)!.status

    it('cria uma transferência com várias peças, todas pendentes', async () => {
      const world = makeWorld()
      const ids = three(world)
      const repo = repoFor(world)
      await new CreateOwnershipTransferUseCase(
        repo as never,
        world.dataSource as never
      ).execute(
        { productIds: ids, toResellerId: world.resellerB.id },
        world.resellerA
      )
      const saved = repo.create.mock.calls[0][0]
      expect(saved.items.map((i) => i.productId)).toEqual(ids)
      expect(saved.items.every((i) => i.status === ItemStatus.PENDING)).toBe(
        true
      )
    })

    it('recusa a criação se qualquer peça não é da origem (nada é criado)', async () => {
      const world = makeWorld()
      const [a] = three(world)
      const foreign = world.addProduct(
        'LT-9',
        ProductStatus.ASSIGNED,
        world.resellerB
      )
      const repo = repoFor(world)
      await expect(
        new CreateOwnershipTransferUseCase(
          repo as never,
          world.dataSource as never
        ).execute(
          { productIds: [a, foreign.id], toResellerId: world.resellerB.id },
          world.resellerA
        )
      ).rejects.toThrow('LT-9')
      expect(repo.create).not.toHaveBeenCalled()
    })

    it('admin aceita só algumas: parcialmente aceito; concluir move só as aceitas', async () => {
      const world = makeWorld()
      const [p1, p2, p3] = three(world)
      const id = seedTransfer(world, [p1, p2, p3])

      await decider(world).execute(
        id,
        [
          { productId: p1, status: ItemStatus.ACCEPTED },
          { productId: p2, status: ItemStatus.ACCEPTED },
          { productId: p3, status: ItemStatus.REJECTED, reason: 'não era essa' }
        ],
        world.admin
      )
      expect(statusOf(world, id)).toBe(
        OwnershipTransferStatus.PARTIALLY_ACCEPTED
      )

      await updater(world).execute(
        id,
        { status: OwnershipTransferStatus.FINISHED },
        world.admin
      )
      expect(statusOf(world, id)).toBe(OwnershipTransferStatus.FINISHED)
      expect(world.inventoryIds(world.resellerB).sort()).toEqual(
        [p1, p2].sort()
      )
      expect(world.inventoryIds(world.resellerA)).toEqual([p3])
      const states = Object.fromEntries(
        itemsOf(world, id).map((i) => [i.productId, i.status])
      )
      expect(states).toEqual({
        [p1]: ItemStatus.DONE,
        [p2]: ItemStatus.DONE,
        [p3]: ItemStatus.REJECTED
      })
    })

    it('não conclui com peça ainda pendente nem sem nenhuma aceita', async () => {
      const world = makeWorld()
      const [p1, p2] = three(world)
      const id = seedTransfer(world, [p1, p2])
      await decider(world).execute(
        id,
        [{ productId: p1, status: ItemStatus.ACCEPTED }],
        world.admin
      )
      await expect(
        updater(world).execute(
          id,
          { status: OwnershipTransferStatus.FINISHED },
          world.admin
        )
      ).rejects.toThrow('Aceite ou recuse todas as peças')

      const other = seedTransfer(world, [p2])
      await decider(world).execute(
        other,
        [{ productId: p2, status: ItemStatus.REJECTED }],
        world.admin
      )
      expect(statusOf(world, other)).toBe(OwnershipTransferStatus.REJECTED)
      await expect(
        updater(world).execute(
          other,
          { status: OwnershipTransferStatus.FINISHED },
          world.admin
        )
      ).rejects.toThrow('Não há peças aceitas')
    })

    it('recebedora recusa só uma peça; não consegue aceitar nem cancelar', async () => {
      const world = makeWorld()
      const [p1, p2] = three(world)
      const id = seedTransfer(world, [p1, p2])
      await expect(
        decider(world).execute(
          id,
          [{ productId: p1, status: ItemStatus.ACCEPTED }],
          world.resellerB
        )
      ).rejects.toThrow(ForbiddenException)
      await decider(world).execute(
        id,
        [{ productId: p1, status: ItemStatus.REJECTED, reason: 'não pedi' }],
        world.resellerB
      )
      const states = Object.fromEntries(
        itemsOf(world, id).map((i) => [i.productId, i.status])
      )
      expect(states).toEqual({
        [p1]: ItemStatus.REJECTED,
        [p2]: ItemStatus.PENDING
      })
      expect(statusOf(world, id)).toBe(OwnershipTransferStatus.PENDING)
    })

    it('criadora cancela o registro inteiro; terceira não mexe', async () => {
      const world = makeWorld()
      const [p1, p2] = three(world)
      const id = seedTransfer(world, [p1, p2])
      await expect(
        decider(world).executeForAll(
          id,
          ItemStatus.CANCELLED,
          makeUser(Role.RESELLER)
        )
      ).rejects.toThrow(ForbiddenException)
      await decider(world).executeForAll(
        id,
        ItemStatus.CANCELLED,
        world.resellerA
      )
      expect(statusOf(world, id)).toBe(OwnershipTransferStatus.CANCELLED)
    })

    it('registro concluído não pode mais ser cancelado nem recusado', async () => {
      const world = makeWorld()
      const [p1] = three(world)
      const id = seedTransfer(world, [p1], OwnershipTransferStatus.FINISHED)
      await expect(
        decider(world).executeForAll(id, ItemStatus.CANCELLED, world.admin)
      ).rejects.toThrow('não pode mudar')
    })

    it('status calculado não pode ser gravado à mão', async () => {
      const world = makeWorld()
      const [p1] = three(world)
      const id = seedTransfer(world, [p1])
      await expect(
        updater(world).execute(
          id,
          { status: OwnershipTransferStatus.PARTIALLY_ACCEPTED },
          world.admin
        )
      ).rejects.toThrow('calculada')
    })
  })

  describe('correção depois de feito', () => {
    const setup = () => {
      const world = makeWorld()
      const p = world.addProduct(
        'LT-1',
        ProductStatus.ASSIGNED,
        world.resellerB
      )
      const original = seedTransfer(
        world,
        [p.id],
        OwnershipTransferStatus.FINISHED
      )
      const build = (repo = repoFor(world)) => ({
        repo,
        create: new CreateOwnershipTransferUseCase(
          repo as never,
          world.dataSource as never
        )
      })
      return { world, p, original, build }
    }

    it('a recebedora registra a volta ligada ao original', async () => {
      const { world, p, original, build } = setup()
      const { repo, create } = build()
      await create.execute(
        {
          productIds: [p.id],
          toResellerId: world.resellerA.id,
          correctsId: original
        },
        world.resellerB
      )
      expect(repo.create).toHaveBeenCalledWith(
        expect.objectContaining({ correctsId: original })
      )
    })

    it('recusa corrigir registro que não está concluído', async () => {
      const { world, p, build } = setup()
      const pending = seedTransfer(world, [p.id])
      await expect(
        build().create.execute(
          {
            productIds: [p.id],
            toResellerId: world.resellerA.id,
            correctsId: pending
          },
          world.resellerB
        )
      ).rejects.toThrow('já concluída')
    })

    it('recusa peça fora do registro original', async () => {
      const { world, original, build } = setup()
      const other = world.addProduct(
        'LT-2',
        ProductStatus.ASSIGNED,
        world.resellerB
      )
      await expect(
        build().create.execute(
          {
            productIds: [other.id],
            toResellerId: world.resellerA.id,
            correctsId: original
          },
          world.resellerB
        )
      ).rejects.toThrow('registro original')
    })

    it('recusa correção que não volta a quem transferiu', async () => {
      const { world, p, original, build } = setup()
      const third = makeUser(Role.RESELLER)
      world.manager.seed(UserTypeOrmEntity, [
        { id: third.id, role: third.role }
      ])
      await expect(
        build().create.execute(
          { productIds: [p.id], toResellerId: third.id, correctsId: original },
          world.resellerB
        )
      ).rejects.toThrow('devolver as peças a quem')
    })
  })

  describe('InventoryService.removeProductsFromReseller', () => {
    it('falha se a peça não está no inventário (não é mais silencioso)', async () => {
      const resellerId = randomUUID() as UUID
      const repo = {
        findByResellerId: jest
          .fn()
          .mockResolvedValue(new Inventory(resellerId)),
        save: jest.fn()
      }
      const service = new InventoryService(
        repo as never,
        {
          warn: jest.fn(),
          log: jest.fn()
        } as never
      )

      await expect(
        service.removeProductsFromReseller(
          resellerId,
          [randomUUID() as UUID],
          makeUser(Role.ADMIN)
        )
      ).rejects.toThrow(ConflictException)
      expect(repo.save).not.toHaveBeenCalled()
    })

    it('falha se a revendedora nem tem inventário', async () => {
      const repo = {
        findByResellerId: jest.fn().mockResolvedValue(null),
        save: jest.fn()
      }
      const service = new InventoryService(
        repo as never,
        {
          warn: jest.fn(),
          log: jest.fn()
        } as never
      )
      await expect(
        service.removeProductsFromReseller(
          randomUUID() as UUID,
          [randomUUID() as UUID],
          makeUser(Role.ADMIN)
        )
      ).rejects.toThrow(ConflictException)
    })
  })
})
