import { randomUUID, UUID } from 'crypto'
import { ForbiddenException } from '@nestjs/common'
import { GetInventoryByIdUseCase } from '@/modules/inventory/application/use-cases/get-inventory-by-id.use-case'
import { GetUserProductsUseCase } from '@/modules/user/application/use-cases/get-user-products.use-case'
import { TransferCustomerUseCase } from '@/modules/customer/application/use-cases/transfer-customer.use-case'
import { Inventory } from '@/modules/inventory/domain/entities/inventory.entity'
import { Role } from '@/modules/user/domain/enums/user-role.enum'
import { makeUser } from '../helpers/stock-fixtures'

describe('Revendedora não acessa dados de outra (regra 6)', () => {
  const me = makeUser(Role.RESELLER)
  const other = makeUser(Role.RESELLER)
  const admin = makeUser(Role.ADMIN)

  describe('GET inventory/:id', () => {
    const build = () => {
      const inventoryService = {
        getInventory: jest
          .fn()
          .mockImplementation(async (id: UUID) => new Inventory(id))
      }
      const productRepository = {
        findManyByIds: jest.fn().mockResolvedValue([])
      }
      const modelRepository = { findManyByIds: jest.fn().mockResolvedValue([]) }
      const userRepository = {
        findById: jest.fn().mockResolvedValue({
          name: { getValue: () => 'Maria' },
          surname: { getValue: () => 'Silva' }
        })
      }
      return {
        inventoryService,
        useCase: new GetInventoryByIdUseCase(
          inventoryService as never,
          productRepository as never,
          modelRepository as never,
          userRepository as never
        )
      }
    }

    it('bloqueia o inventário de outra revendedora', async () => {
      const { useCase, inventoryService } = build()
      await expect(useCase.execute(other.id, me)).rejects.toThrow(
        ForbiddenException
      )
      expect(inventoryService.getInventory).not.toHaveBeenCalled()
    })

    it('permite o próprio inventário', async () => {
      const { useCase } = build()
      await expect(useCase.execute(me.id, me)).resolves.toMatchObject({
        resellerId: me.id,
        resellerName: 'Maria Silva'
      })
    })

    it('admin pode consultar qualquer um', async () => {
      const { useCase } = build()
      await expect(useCase.execute(other.id, admin)).resolves.toBeDefined()
    })
  })

  describe('GET users/:id/products', () => {
    it('bloqueia o estoque de outra revendedora', async () => {
      const userRepository = { findById: jest.fn() }
      const useCase = new GetUserProductsUseCase(
        userRepository as never,
        {} as never,
        {} as never,
        {} as never
      )
      await expect(useCase.execute(other.id, me)).rejects.toThrow(
        ForbiddenException
      )
      expect(userRepository.findById).not.toHaveBeenCalled()
    })
  })

  describe('POST customers/:id/transfer', () => {
    it('não permite transferir cliente da carteira de outra revendedora', async () => {
      const portfolioService = { getPortfolio: jest.fn() }
      const dispatcher = { dispatch: jest.fn() }
      const useCase = new TransferCustomerUseCase(
        { findById: jest.fn() } as never,
        dispatcher as never,
        portfolioService as never
      )

      await expect(
        useCase.execute(
          randomUUID() as UUID,
          { fromResellerId: other.id, toResellerId: me.id },
          me
        )
      ).rejects.toThrow(ForbiddenException)
      expect(dispatcher.dispatch).not.toHaveBeenCalled()
    })
  })
})
