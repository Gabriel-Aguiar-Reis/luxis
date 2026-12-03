import { randomUUID, UUID } from 'crypto'
import {
  BadRequestException,
  ConflictException,
  ForbiddenException
} from '@nestjs/common'
import { CreateOwnershipTransferUseCase } from '@/modules/ownership-transfer/application/use-cases/create-ownership-transfer.use-case'
import { UpdateOwnershipTransferUseCase } from '@/modules/ownership-transfer/application/use-cases/update-ownership-transfer.use-case'
import { DeleteOwnershipTransferUseCase } from '@/modules/ownership-transfer/application/use-cases/delete-ownership-transfer.use-case'
import { UpdateStatusOwnershipTransferUseCase } from '@/modules/ownership-transfer/application/use-cases/update-status-ownership-transfer.use-case'
import { GetOneOwnershipTransferUseCase } from '@/modules/ownership-transfer/application/use-cases/get-one-ownership-transfer.use-case'
import { OwnershipTransfer } from '@/modules/ownership-transfer/domain/entities/ownership-transfer.entity'
import { OwnershipTransferStatus } from '@/modules/ownership-transfer/domain/enums/ownership-transfer-status.enum'
import { ProductStatus } from '@/modules/product/domain/enums/product-status.enum'
import { InventoryService } from '@/modules/inventory/application/services/inventory.service'
import { Inventory } from '@/modules/inventory/domain/entities/inventory.entity'
import { OwnershipTransferCaslRule } from '@/shared/infra/auth/casl/rules/ownership-transfer.rules'
import { CaslAbilityFactory } from '@/shared/infra/auth/casl/casl-ability.factory'
import { Actions } from '@/shared/infra/auth/enums/actions.enum'
import { OwnershipTransferTypeOrmEntity } from '@/shared/infra/persistence/typeorm/ownership-transfer/ownership-transfer.typeorm.entity'
import { makeUser, makeWorld } from '../helpers/stock-fixtures'
import { Role } from '@/modules/user/domain/enums/user-role.enum'

function repoFor(world: ReturnType<typeof makeWorld>) {
  return {
    create: jest.fn(async (t: OwnershipTransfer) => t),
    update: jest.fn(async (t: OwnershipTransfer) => t),
    delete: jest.fn(async () => undefined),
    updateStatus: jest.fn(
      async (id: UUID, status: OwnershipTransferStatus) => ({
        id,
        status
      })
    ),
    findById: jest.fn(async (id: UUID) => {
      const row = world.manager
        .rows(OwnershipTransferTypeOrmEntity)
        .find((r) => r.id === id)
      return row
        ? new OwnershipTransfer(
            row.id,
            row.productId,
            row.fromResellerId,
            row.toResellerId,
            new Date(),
            row.status
          )
        : null
    })
  }
}

function seedTransfer(
  world: ReturnType<typeof makeWorld>,
  productId: UUID,
  status = OwnershipTransferStatus.PENDING
) {
  const id = randomUUID() as UUID
  world.manager.seed(OwnershipTransferTypeOrmEntity, [
    {
      id,
      productId,
      fromResellerId: world.resellerA.id,
      toResellerId: world.resellerB.id,
      transferDate: new Date(),
      status
    }
  ])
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
        { productId: p.id, toResellerId: world.resellerB.id },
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
            productId: p.id,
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
          { productId: p.id, toResellerId: world.resellerB.id },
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
          { productId: p.id, toResellerId: world.resellerA.id },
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
          { productId: p.id, toResellerId: world.resellerB.id },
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
          { productId: p.id, toResellerId: world.resellerB.id },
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

      await new UpdateStatusOwnershipTransferUseCase(
        repoFor(world) as never,
        world.dataSource as never
      ).execute(id, { status: OwnershipTransferStatus.FINISHED }, world.admin)

      expect(world.inventoryIds(world.resellerA)).toEqual([])
      expect(world.inventoryIds(world.resellerB)).toEqual([p.id])
      expect(world.statusOf(p.id)).toBe(ProductStatus.ASSIGNED)
    })

    it('falha e não altera nada se a origem já não tem a peça', async () => {
      const world = makeWorld()
      const p = world.addProduct('LT-002', ProductStatus.ASSIGNED)
      const id = seedTransfer(world, p.id, OwnershipTransferStatus.APPROVED)

      await expect(
        new UpdateStatusOwnershipTransferUseCase(
          repoFor(world) as never,
          world.dataSource as never
        ).execute(id, { status: OwnershipTransferStatus.FINISHED }, world.admin)
      ).rejects.toThrow('A peça LT-002 não está no estoque desta revendedora.')
      expect(world.inventoryIds(world.resellerB)).toEqual([])
    })
  })

  describe('editar/excluir só em PENDING', () => {
    it('não edita transferência aprovada', async () => {
      const world = makeWorld()
      const p = world.addProduct(
        'LT-001',
        ProductStatus.ASSIGNED,
        world.resellerA
      )
      const id = seedTransfer(world, p.id, OwnershipTransferStatus.APPROVED)
      await expect(
        new UpdateOwnershipTransferUseCase(
          repoFor(world) as never,
          world.dataSource as never
        ).execute(id, {})
      ).rejects.toThrow('Apenas transferências pendentes')
    })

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
        randomUUID(),
        me.id,
        other as UUID,
        new Date()
      )
      const asTo = new OwnershipTransfer(
        randomUUID(),
        randomUUID(),
        other as UUID,
        me.id,
        new Date()
      )
      const unrelated = new OwnershipTransfer(
        randomUUID(),
        randomUUID(),
        other as UUID,
        randomUUID(),
        new Date()
      )

      expect(ability.can(Actions.Read, asFrom)).toBe(true)
      expect(ability.can(Actions.Read, asTo)).toBe(true)
      expect(ability.can(Actions.Read, unrelated)).toBe(false)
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
