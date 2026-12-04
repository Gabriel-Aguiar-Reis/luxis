import { randomUUID, UUID } from 'crypto'
import { GetAllOwnershipTransferUseCase } from '@/modules/ownership-transfer/application/use-cases/get-all-ownership-transfer.use-case'
import { Role } from '@/modules/user/domain/enums/user-role.enum'
import { makeUser } from '../helpers/stock-fixtures'

const name = (value: string) => ({ getValue: () => value })

function setup(opts: { modelKnown: boolean; productKnown?: boolean }) {
  const productId = randomUUID() as UUID
  const modelId = randomUUID() as UUID
  const fromId = randomUUID() as UUID
  const toId = randomUUID() as UUID
  const transfer = {
    id: randomUUID() as UUID,
    items: [{ productId, status: 'PENDING', reason: null }],
    correctsId: null,
    fromResellerId: fromId,
    toResellerId: toId,
    transferDate: new Date('2026-12-02'),
    status: 'PENDING'
  }
  const product = {
    id: productId,
    modelId,
    serialNumber: name('LT-001'),
    salePrice: name('150.00')
  }
  const transfers = {
    findAll: jest.fn(async () => [transfer]),
    findAllByResellerId: jest.fn(async () => [transfer]),
    findCorrections: jest.fn(async () => [])
  }
  const products = {
    findManyByIds: jest.fn(async () =>
      opts.productKnown === false ? [] : [product]
    )
  }
  const users = {
    findManyByIds: jest.fn(async () => [
      { id: fromId, name: name('Ana'), surname: name('Souza') },
      { id: toId, name: name('Bia'), surname: name('Lima') }
    ])
  }
  const models = {
    findManyByIds: jest.fn(async () =>
      opts.modelKnown ? [{ id: modelId, name: name('Anel Solitário') }] : []
    )
  }
  const useCase = new GetAllOwnershipTransferUseCase(
    transfers as never,
    products as never,
    users as never,
    models as never
  )
  return { useCase, models }
}

describe('Listagem de transferências: modelo e preço', () => {
  it('devolve modelName e salePrice da peça', async () => {
    const { useCase } = setup({ modelKnown: true })
    const [transfer] = await useCase.execute(makeUser(Role.ADMIN))
    const [item] = transfer.products
    expect(item.serialNumber).toBe('LT-001')
    expect(item.modelName).toBe('Anel Solitário')
    expect(item.salePrice).toBe('150.00')
  })

  it('mantém a linha com modelName null quando o modelo foi removido', async () => {
    const { useCase } = setup({ modelKnown: false })
    const [transfer] = await useCase.execute(makeUser(Role.ADMIN))
    const [item] = transfer.products
    expect(item.serialNumber).toBe('LT-001')
    expect(item.modelName).toBeNull()
    expect(item.salePrice).toBe('150.00')
  })

  it('mantém a linha com modelName e salePrice null quando a peça não existe mais', async () => {
    const { useCase } = setup({ modelKnown: false, productKnown: false })
    const [transfer] = await useCase.execute(makeUser(Role.ADMIN))
    const [item] = transfer.products
    expect(item.serialNumber).toBe('')
    expect(item.modelName).toBeNull()
    expect(item.salePrice).toBeNull()
  })
})
