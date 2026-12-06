import { randomUUID, UUID } from 'crypto'
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException
} from '@nestjs/common'
import { plainToInstance } from 'class-transformer'
import { validate } from 'class-validator'
import {
  ConfirmOrderDto,
  UpdateOrderStatusDto
} from '@/modules/order/application/dtos/order.dto'
import { ConfirmOrderUseCase } from '@/modules/order/application/use-cases/confirm-order.use-case'
import { OrderItem } from '@/modules/order/domain/entities/order-item.entity'
import { OrderItemAvailability } from '@/modules/order/domain/enums/order-item-availability.enum'
import { OrderStatus } from '@/modules/order/domain/enums/order-status.enum'
import { PaymentMethod } from '@/modules/sale/domain/enums/payment-method.enum'
import { Role } from '@/modules/user/domain/enums/user-role.enum'
import { makeUser } from '../helpers/stock-fixtures'
import { makeOrder } from './order-fixtures'

const id = () => randomUUID() as UUID

describe('ConfirmOrderUseCase', () => {
  const reseller = makeUser(Role.RESELLER)
  const admin = makeUser(Role.ADMIN)

  const modelA = id()
  const modelB = id()
  const itemA = id()
  const itemB = id()
  const pieceA1 = id()
  const pieceA2 = id()
  const pieceB1 = id()
  const pieceOther = id()

  const mkOrder = (over: Parameters<typeof makeOrder>[0] = {}) =>
    makeOrder({
      resellerId: reseller.id,
      status: OrderStatus.CONTACTED,
      items: [
        new OrderItem(
          itemA,
          modelA,
          2,
          '100.00',
          OrderItemAvailability.HAVE,
          0,
          null,
          null,
          null
        ),
        new OrderItem(
          itemB,
          modelB,
          1,
          '50.00',
          OrderItemAvailability.HAVE,
          0,
          null,
          null,
          null
        )
      ],
      ...over
    })

  const baseDto = (over: Partial<ConfirmOrderDto> = {}): ConfirmOrderDto =>
    Object.assign(new ConfirmOrderDto(), {
      pieces: [
        { itemId: itemA, productIds: [pieceA1, pieceA2] },
        { itemId: itemB, productIds: [pieceB1] }
      ],
      priceMode: 'CURRENT',
      saleDate: new Date('2026-12-06'),
      paymentMethod: PaymentMethod.PIX,
      numberInstallments: 1,
      installmentsInterval: 0,
      ...over
    })

  const build = (order: ReturnType<typeof makeOrder> | null) => {
    let status = order?.status
    const orders = {
      findById: jest.fn().mockImplementation(async () => {
        return order ? Object.assign(Object.create(order), { status }) : null
      }),
      findProductModelIds: jest.fn().mockResolvedValue(
        new Map<string, string>([
          [pieceA1, modelA],
          [pieceA2, modelA],
          [pieceB1, modelB],
          [pieceOther, modelB]
        ])
      ),
      confirm: jest.fn().mockImplementation(async (_id, from) => {
        if (status !== from) return null
        status = OrderStatus.CONFIRMED
        return order
      }),
      revertConfirmation: jest.fn().mockImplementation(async (_id, prev) => {
        status = prev
        return true
      })
    }
    const pricing = {
      currentPrices: jest.fn().mockResolvedValue(
        new Map<string, string>([
          [modelA, '120.00'],
          [modelB, '60.00']
        ])
      )
    }
    const createSale = {
      execute: jest.fn().mockResolvedValue({ id: 'sale-1' })
    }
    const updateStatus = {
      execute: jest.fn().mockImplementation(async (_u, _id, to) => {
        status = to
        return { id: order?.id, status: to }
      })
    }
    return {
      orders,
      pricing,
      createSale,
      updateStatus,
      useCase: new ConfirmOrderUseCase(
        orders as never,
        pricing as never,
        createSale as never,
        updateStatus as never
      )
    }
  }

  it('KEEP_ORDER por revendedora dá 403', async () => {
    const order = mkOrder()
    const { useCase, orders } = build(order)
    await expect(
      useCase.execute(
        reseller,
        order.id,
        baseDto({ priceMode: 'KEEP_ORDER', keepPriceReason: 'combinado antes' })
      )
    ).rejects.toBeInstanceOf(ForbiddenException)
    expect(orders.confirm).not.toHaveBeenCalled()
  })

  it('KEEP_ORDER sem motivo dá 400', async () => {
    const order = mkOrder({ resellerId: null })
    const { useCase, orders } = build(order)
    for (const keepPriceReason of [undefined, '', '  abc ']) {
      await expect(
        useCase.execute(
          admin,
          order.id,
          baseDto({ priceMode: 'KEEP_ORDER', keepPriceReason })
        )
      ).rejects.toBeInstanceOf(BadRequestException)
    }
    expect(orders.confirm).not.toHaveBeenCalled()
  })

  it('contagem de peças diferente de quantidade menos retirada dá 400', async () => {
    const order = mkOrder()
    const { useCase, orders } = build(order)
    await expect(
      useCase.execute(
        reseller,
        order.id,
        baseDto({
          pieces: [
            { itemId: itemA, productIds: [pieceA1] },
            { itemId: itemB, productIds: [pieceB1] }
          ]
        })
      )
    ).rejects.toBeInstanceOf(BadRequestException)
    // com retirada, a contagem esperada cai
    await expect(
      useCase.execute(
        reseller,
        order.id,
        baseDto({
          retired: [{ itemId: itemA, quantity: 1 }],
          pieces: [
            { itemId: itemA, productIds: [pieceA1, pieceA2] },
            { itemId: itemB, productIds: [pieceB1] }
          ]
        })
      )
    ).rejects.toBeInstanceOf(BadRequestException)
    expect(orders.confirm).not.toHaveBeenCalled()
  })

  it('retirada inválida (item de outro pedido ou fora de 0..quantidade) dá 400', async () => {
    const order = mkOrder()
    const { useCase } = build(order)
    for (const retired of [
      [{ itemId: id(), quantity: 1 }],
      [{ itemId: itemB, quantity: 2 }],
      [{ itemId: itemB, quantity: -1 }]
    ]) {
      await expect(
        useCase.execute(reseller, order.id, baseDto({ retired }))
      ).rejects.toBeInstanceOf(BadRequestException)
    }
  })

  it('peça de outro modelo dá 400', async () => {
    const order = mkOrder()
    const { useCase, orders } = build(order)
    await expect(
      useCase.execute(
        reseller,
        order.id,
        baseDto({
          pieces: [
            { itemId: itemA, productIds: [pieceA1, pieceOther] },
            { itemId: itemB, productIds: [pieceB1] }
          ]
        })
      )
    ).rejects.toBeInstanceOf(BadRequestException)
    expect(orders.confirm).not.toHaveBeenCalled()
  })

  it('tudo retirado dá 400 sugerindo marcar como Perdido', async () => {
    const order = mkOrder()
    const { useCase, orders } = build(order)
    const err = await useCase
      .execute(
        reseller,
        order.id,
        baseDto({
          retired: [
            { itemId: itemA, quantity: 2 },
            { itemId: itemB, quantity: 1 }
          ],
          pieces: []
        })
      )
      .catch((e) => e)
    expect(err).toBeInstanceOf(BadRequestException)
    expect(String(err.message)).toMatch(/Perdido/)
    expect(orders.confirm).not.toHaveBeenCalled()
  })

  it('confirmação parcial grava retiredQuantity, cria a venda só com as peças escolhidas e total recalculado', async () => {
    const order = mkOrder()
    const { useCase, orders, createSale, pricing } = build(order)
    const result = await useCase.execute(
      reseller,
      order.id,
      baseDto({
        retired: [{ itemId: itemA, quantity: 1 }],
        pieces: [
          { itemId: itemA, productIds: [pieceA1] },
          { itemId: itemB, productIds: [pieceB1] }
        ]
      })
    )
    expect(result).toEqual({ saleId: 'sale-1' })
    expect(pricing.currentPrices).toHaveBeenCalled()
    expect(orders.confirm).toHaveBeenCalledWith(
      order.id,
      OrderStatus.CONTACTED,
      expect.any(Date),
      null,
      [{ itemId: itemA, quantity: 1 }]
    )
    const [dto, user, extras] = createSale.execute.mock.calls[0]
    expect(user).toBe(reseller)
    expect(dto.productIds).toEqual([pieceA1, pieceB1])
    expect(dto.customerId).toBe(order.customerId)
    expect(dto.paymentMethod).toBe(PaymentMethod.PIX)
    expect(extras.orderId).toBe(order.id)
    // preço atual do modelo: A=120, B=60
    expect([...extras.appliedPrices]).toEqual([
      [pieceA1, '120.00'],
      [pieceB1, '60.00']
    ])
  })

  it('KEEP_ORDER pela administração usa o preço do item e grava o motivo', async () => {
    const order = mkOrder({ resellerId: null })
    const { useCase, orders, createSale } = build(order)
    await useCase.execute(
      admin,
      order.id,
      baseDto({
        priceMode: 'KEEP_ORDER',
        keepPriceReason: ' combinado no zap '
      })
    )
    expect([...createSale.execute.mock.calls[0][2].appliedPrices]).toEqual([
      [pieceA1, '100.00'],
      [pieceA2, '100.00'],
      [pieceB1, '50.00']
    ])
    expect(orders.confirm.mock.calls[0][3]).toBe('combinado no zap')
  })

  it('pedido migrado usa sempre o preço atual, mesmo com KEEP_ORDER da administração', async () => {
    const order = mkOrder({ resellerId: null, migrated: true })
    const { useCase, orders, createSale } = build(order)
    await useCase.execute(
      admin,
      order.id,
      baseDto({ priceMode: 'KEEP_ORDER', keepPriceReason: 'motivo valido' })
    )
    expect(createSale.execute.mock.calls[0][2].appliedPrices.get(pieceA1)).toBe(
      '120.00'
    )
    expect(orders.confirm.mock.calls[0][3]).toBeNull()
  })

  it.each([OrderStatus.CONFIRMED, OrderStatus.LOST, OrderStatus.EXPIRED])(
    'pedido já %s dá 409',
    async (status) => {
      const order = mkOrder({ status })
      const { useCase, orders, createSale } = build(order)
      await expect(
        useCase.execute(reseller, order.id, baseDto())
      ).rejects.toBeInstanceOf(ConflictException)
      expect(orders.confirm).not.toHaveBeenCalled()
      expect(createSale.execute).not.toHaveBeenCalled()
    }
  )

  it('pedido de outra revendedora ou inexistente dá o mesmo 404', async () => {
    const alheio = build(mkOrder({ resellerId: id() }))
    const inexistente = build(null)
    const e1 = await alheio.useCase
      .execute(reseller, id(), baseDto())
      .catch((e) => e)
    const e2 = await inexistente.useCase
      .execute(reseller, id(), baseDto())
      .catch((e) => e)
    expect(e1).toBeInstanceOf(NotFoundException)
    expect(e1.message).toBe(e2.message)
    expect(alheio.createSale.execute).not.toHaveBeenCalled()
  })

  it('de NEW passa por CONTACTED e a cliente entra na carteira', async () => {
    const order = mkOrder({ status: OrderStatus.NEW })
    const { useCase, orders, updateStatus, createSale } = build(order)
    await useCase.execute(reseller, order.id, baseDto())
    // a entrada na carteira é o caminho existente do PATCH para CONTACTED
    expect(updateStatus.execute).toHaveBeenCalledWith(
      reseller,
      order.id,
      OrderStatus.CONTACTED
    )
    expect(orders.confirm.mock.calls[0][1]).toBe(OrderStatus.CONTACTED)
    expect(updateStatus.execute.mock.invocationCallOrder[0]).toBeLessThan(
      createSale.execute.mock.invocationCallOrder[0]
    )
  })

  it('se a criação da venda falha, o status volta ao anterior e o erro sobe', async () => {
    const order = mkOrder()
    const { useCase, orders, createSale } = build(order)
    createSale.execute.mockRejectedValue(new ConflictException('sem estoque'))
    await expect(
      useCase.execute(reseller, order.id, baseDto())
    ).rejects.toBeInstanceOf(ConflictException)
    expect(orders.revertConfirmation).toHaveBeenCalledWith(
      order.id,
      OrderStatus.CONTACTED,
      [
        { itemId: itemA, quantity: 0 },
        { itemId: itemB, quantity: 0 }
      ]
    )
    // venda falhou ANTES de qualquer outra coisa: a ordem é confirmar, vender, reverter
    expect(orders.confirm.mock.invocationCallOrder[0]).toBeLessThan(
      createSale.execute.mock.invocationCallOrder[0]
    )
  })

  it('preço atual zero dá 409 para a revendedora e nada é confirmado', async () => {
    const order = mkOrder()
    const { useCase, orders, pricing, createSale } = build(order)
    pricing.currentPrices.mockResolvedValue(
      new Map<string, string>([
        [modelA, '0.00'],
        [modelB, '60.00']
      ])
    )
    await expect(
      useCase.execute(reseller, order.id, baseDto())
    ).rejects.toBeInstanceOf(ConflictException)
    expect(orders.confirm).not.toHaveBeenCalled()
    expect(createSale.execute).not.toHaveBeenCalled()
  })

  it('preço atual zero não impede a administração de manter o preço do pedido', async () => {
    const order = mkOrder({ resellerId: null })
    const { useCase, pricing, createSale } = build(order)
    pricing.currentPrices.mockResolvedValue(
      new Map<string, string>([
        [modelA, '0.00'],
        [modelB, '0.00']
      ])
    )
    const result = await useCase.execute(
      admin,
      order.id,
      baseDto({ priceMode: 'KEEP_ORDER', keepPriceReason: 'combinado antes' })
    )
    expect(result).toEqual({ saleId: 'sale-1' })
    expect(createSale.execute).toHaveBeenCalled()
  })

  it('se a reversão da confirmação lança, o erro original da venda é o que sobe', async () => {
    const order = mkOrder()
    const { useCase, orders, createSale } = build(order)
    const original = new ConflictException('sem estoque')
    createSale.execute.mockRejectedValue(original)
    orders.revertConfirmation.mockRejectedValue(new Error('banco caiu'))
    await expect(useCase.execute(reseller, order.id, baseDto())).rejects.toBe(
      original
    )
    expect(orders.revertConfirmation).toHaveBeenCalled()
  })

  it('perdeu a corrida da confirmação: 409 e nenhuma venda criada', async () => {
    const order = mkOrder()
    const { useCase, orders, createSale } = build(order)
    orders.confirm.mockResolvedValue(null)
    await expect(
      useCase.execute(reseller, order.id, baseDto())
    ).rejects.toBeInstanceOf(ConflictException)
    expect(createSale.execute).not.toHaveBeenCalled()
    expect(orders.revertConfirmation).not.toHaveBeenCalled()
  })
})

describe('PATCH status', () => {
  const check = async (status: string) =>
    validate(plainToInstance(UpdateOrderStatusDto, { status }))

  it('PATCH status com CONFIRMED dá 400 (a confirmação tem rota própria)', async () => {
    expect((await check('CONFIRMED')).length).toBeGreaterThan(0)
    expect(await check('CONTACTED')).toHaveLength(0)
    expect(await check('LOST')).toHaveLength(0)
  })
})
