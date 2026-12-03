import { randomUUID, UUID } from 'crypto'
import { BadRequestException, ConflictException } from '@nestjs/common'
import { CreateShipmentUseCase } from '@/modules/shipment/application/use-cases/create-shipment.use-case'
import { UpdateShipmentUseCase } from '@/modules/shipment/application/use-cases/update-shipment.use-case'
import { UpdateStatusShipmentUseCase } from '@/modules/shipment/application/use-cases/update-status-shipment.use-case'
import { Shipment } from '@/modules/shipment/domain/entities/shipment.entity'
import { ShipmentStatus } from '@/modules/shipment/domain/enums/shipment-status.enum'
import { ProductStatus } from '@/modules/product/domain/enums/product-status.enum'
import { ShipmentTypeOrmEntity } from '@/shared/infra/persistence/typeorm/shipment/shipment.typeorm.entity'
import { makeWorld } from '../helpers/stock-fixtures'

function repoFor(world: ReturnType<typeof makeWorld>) {
  return {
    create: jest.fn(async (s: Shipment) => s),
    update: jest.fn(async (s: Shipment) => s),
    updateStatus: jest.fn(async (id: UUID, status: ShipmentStatus) => ({
      id,
      status
    })),
    findById: jest.fn(async (id: UUID) => {
      const row = world.manager
        .rows(ShipmentTypeOrmEntity)
        .find((r) => r.id === id)
      return row
        ? new Shipment(
            row.id,
            row.resellerId,
            new Date(),
            row.status,
            row.productIds
          )
        : null
    })
  }
}

function seedShipment(
  world: ReturnType<typeof makeWorld>,
  productIds: UUID[],
  status = ShipmentStatus.PENDING
) {
  const id = randomUUID() as UUID
  world.manager.seed(ShipmentTypeOrmEntity, [
    {
      id,
      resellerId: world.resellerA.id,
      productIds,
      status,
      createdAt: new Date()
    }
  ])
  return id
}

describe('Romaneios (regra 5)', () => {
  describe('criar', () => {
    it('aceita peças IN_STOCK livres', async () => {
      const world = makeWorld()
      const p = world.addProduct('LT-001', ProductStatus.IN_STOCK)
      const repo = repoFor(world)

      await new CreateShipmentUseCase(
        repo as never,
        world.dataSource as never
      ).execute({
        resellerId: world.resellerA.id,
        productIds: [p.id]
      })

      expect(repo.create).toHaveBeenCalled()
    })

    it('recusa peça que não existe', async () => {
      const world = makeWorld()
      await expect(
        new CreateShipmentUseCase(
          repoFor(world) as never,
          world.dataSource as never
        ).execute({
          resellerId: world.resellerA.id,
          productIds: [randomUUID() as UUID]
        })
      ).rejects.toThrow(BadRequestException)
    })

    it('recusa peça que não está IN_STOCK, citando o número de série', async () => {
      const world = makeWorld()
      const p = world.addProduct(
        'LT-002',
        ProductStatus.ASSIGNED,
        world.resellerB
      )
      await expect(
        new CreateShipmentUseCase(
          repoFor(world) as never,
          world.dataSource as never
        ).execute({ resellerId: world.resellerA.id, productIds: [p.id] })
      ).rejects.toThrow('A peça LT-002 não está no estoque central')
    })

    it('recusa duplicados', async () => {
      const world = makeWorld()
      const p = world.addProduct('LT-003', ProductStatus.IN_STOCK)
      await expect(
        new CreateShipmentUseCase(
          repoFor(world) as never,
          world.dataSource as never
        ).execute({
          resellerId: world.resellerA.id,
          productIds: [p.id, p.id]
        })
      ).rejects.toThrow('mais de uma vez')
    })

    it.each([ShipmentStatus.PENDING, ShipmentStatus.APPROVED])(
      'recusa peça que já está em romaneio %s',
      async (status) => {
        const world = makeWorld()
        const p = world.addProduct('LT-004', ProductStatus.IN_STOCK)
        seedShipment(world, [p.id], status)

        await expect(
          new CreateShipmentUseCase(
            repoFor(world) as never,
            world.dataSource as never
          ).execute({ resellerId: world.resellerA.id, productIds: [p.id] })
        ).rejects.toThrow('já está em outro romaneio')
      }
    )

    it('permite peça de romaneio cancelado', async () => {
      const world = makeWorld()
      const p = world.addProduct('LT-005', ProductStatus.IN_STOCK)
      seedShipment(world, [p.id], ShipmentStatus.CANCELLED)

      await expect(
        new CreateShipmentUseCase(
          repoFor(world) as never,
          world.dataSource as never
        ).execute({ resellerId: world.resellerA.id, productIds: [p.id] })
      ).resolves.toBeDefined()
    })

    it('recusa destinatário que não é revendedora', async () => {
      const world = makeWorld()
      const p = world.addProduct('LT-006', ProductStatus.IN_STOCK)
      await expect(
        new CreateShipmentUseCase(
          repoFor(world) as never,
          world.dataSource as never
        ).execute({ resellerId: world.admin.id, productIds: [p.id] })
      ).rejects.toThrow('Revendedora não encontrada')
    })
  })

  describe('editar', () => {
    it('só em PENDING', async () => {
      const world = makeWorld()
      const p = world.addProduct('LT-001', ProductStatus.IN_STOCK)
      const id = seedShipment(world, [p.id], ShipmentStatus.APPROVED)

      await expect(
        new UpdateShipmentUseCase(
          repoFor(world) as never,
          world.dataSource as never
        ).execute(id, { productIds: [p.id] })
      ).rejects.toThrow('Apenas romaneios pendentes')
    })

    it('não conta o próprio romaneio como conflito', async () => {
      const world = makeWorld()
      const p = world.addProduct('LT-001', ProductStatus.IN_STOCK)
      const id = seedShipment(world, [p.id])
      const repo = repoFor(world)

      await new UpdateShipmentUseCase(
        repo as never,
        world.dataSource as never
      ).execute(id, { productIds: [p.id] })
      expect(repo.update).toHaveBeenCalled()
    })

    it('recusa peça presente em outro romaneio em andamento', async () => {
      const world = makeWorld()
      const p1 = world.addProduct('LT-001', ProductStatus.IN_STOCK)
      const p2 = world.addProduct('LT-002', ProductStatus.IN_STOCK)
      const id = seedShipment(world, [p1.id])
      seedShipment(world, [p2.id], ShipmentStatus.APPROVED)

      await expect(
        new UpdateShipmentUseCase(
          repoFor(world) as never,
          world.dataSource as never
        ).execute(id, { productIds: [p2.id] })
      ).rejects.toThrow(ConflictException)
    })
  })

  describe('DELIVERED', () => {
    it('em uma transação: peças ASSIGNED e inventário da revendedora', async () => {
      const world = makeWorld()
      const p1 = world.addProduct('LT-001', ProductStatus.IN_STOCK)
      const p2 = world.addProduct('LT-002', ProductStatus.IN_STOCK)
      const id = seedShipment(world, [p1.id, p2.id], ShipmentStatus.APPROVED)

      await new UpdateStatusShipmentUseCase(
        repoFor(world) as never,
        world.dataSource as never
      ).execute(id, ShipmentStatus.DELIVERED, world.admin)

      expect(world.statusOf(p1.id)).toBe(ProductStatus.ASSIGNED)
      expect(world.statusOf(p2.id)).toBe(ProductStatus.ASSIGNED)
      expect(world.inventoryIds(world.resellerA).sort()).toEqual(
        [p1.id, p2.id].sort()
      )
      expect(
        world.manager.rows(ShipmentTypeOrmEntity).find((r) => r.id === id)
          ?.status
      ).toBe(ShipmentStatus.DELIVERED)
    })

    it('erro claro e nada alterado se uma peça já não está IN_STOCK', async () => {
      const world = makeWorld()
      const p1 = world.addProduct('LT-001', ProductStatus.IN_STOCK)
      const p2 = world.addProduct('LT-002', ProductStatus.SOLD)
      const id = seedShipment(world, [p1.id, p2.id], ShipmentStatus.APPROVED)

      await expect(
        new UpdateStatusShipmentUseCase(
          repoFor(world) as never,
          world.dataSource as never
        ).execute(id, ShipmentStatus.DELIVERED, world.admin)
      ).rejects.toThrow('A peça LT-002 não está mais no estoque central')

      expect(world.statusOf(p1.id)).toBe(ProductStatus.IN_STOCK)
      expect(world.inventoryIds(world.resellerA)).toEqual([])
      expect(
        world.manager.rows(ShipmentTypeOrmEntity).find((r) => r.id === id)
          ?.status
      ).toBe(ShipmentStatus.APPROVED)
    })

    it('não entrega romaneio pendente (pula etapa)', async () => {
      const world = makeWorld()
      const p1 = world.addProduct('LT-001', ProductStatus.IN_STOCK)
      const id = seedShipment(world, [p1.id])

      await expect(
        new UpdateStatusShipmentUseCase(
          repoFor(world) as never,
          world.dataSource as never
        ).execute(id, ShipmentStatus.DELIVERED, world.admin)
      ).rejects.toThrow(BadRequestException)
    })
  })
})
