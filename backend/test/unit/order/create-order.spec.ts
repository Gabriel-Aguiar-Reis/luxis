import { ConflictException, NotFoundException } from '@nestjs/common'
import {
  CreateOrderUseCase,
  ORDER_IDEMPOTENCY_WINDOW_MS,
  ProfileIncompleteException
} from '@/modules/order/application/use-cases/create-order.use-case'
import { CustomerStatus } from '@/modules/customer/domain/enums/customer-status.enum'
import {
  collectKeys,
  makeCustomer,
  makeOrder,
  SETTINGS
} from './order-fixtures'

const FORBIDDEN_KEYS = [
  'id',
  'name',
  'phone',
  'whatsapp',
  'resellerId',
  'reseller',
  'distance',
  'distanceKm',
  'lat',
  'lng',
  'latitude',
  'longitude',
  'customerId',
  'assignedBy',
  'email',
  'cpf',
  'cpfMask',
  'cep'
]

describe('CreateOrderUseCase', () => {
  const principal = { sub: 'sub-1', email: 'x@example.com' }

  const build = (
    over: {
      customer?: ReturnType<typeof makeCustomer> | null
      visible?: boolean
      modelId?: string | null
      routed?: {
        reused?: boolean
        order?: ReturnType<typeof makeOrder>
        resellerPhone?: string | null
      }
      settings?: Partial<typeof SETTINGS>
    } = {}
  ) => {
    const customers = {
      findByCognitoSub: jest
        .fn()
        .mockResolvedValue(
          over.customer === undefined ? makeCustomer() : over.customer
        )
    }
    const catalog = {
      findBySlug: jest
        .fn()
        .mockResolvedValue(
          over.visible === false ? null : { slug: 'brinco', name: 'Brinco Lua' }
        )
    }
    const orders = {
      findModelIdBySlug: jest
        .fn()
        .mockResolvedValue(
          over.modelId === undefined ? 'model-1' : over.modelId
        ),
      routeAndCreate: jest.fn().mockResolvedValue({
        order: over.routed?.order ?? makeOrder({ code: 'K7M2QX' }),
        reused: over.routed?.reused ?? false,
        resellerPhone:
          over.routed?.resellerPhone === undefined
            ? '(21) 98888-7777'
            : over.routed.resellerPhone
      })
    }
    const settings = { ...SETTINGS, ...over.settings }
    const siteSettings = { get: jest.fn().mockResolvedValue(settings) }
    const useCase = new CreateOrderUseCase(
      customers as never,
      catalog as never,
      siteSettings as never,
      orders as never
    )
    return { useCase, customers, catalog, orders, siteSettings }
  }

  it('cliente sem perfil criado: 409 PROFILE_INCOMPLETE com mensagem genérica', async () => {
    const { useCase, orders } = build({ customer: null })
    const err = await useCase.execute(principal, 'brinco').catch((e) => e)
    expect(err).toBeInstanceOf(ProfileIncompleteException)
    expect(err).toBeInstanceOf(ConflictException)
    expect(err.getStatus()).toBe(409)
    // o filtro global usa o nome da exceção como `error`
    expect(err.name).toBe('PROFILE_INCOMPLETE')
    expect(err.message).toBe('Complete seu cadastro para continuar.')
    expect(orders.routeAndCreate).not.toHaveBeenCalled()
  })

  it.each([
    CustomerStatus.PENDING_PROFILE,
    CustomerStatus.LEGACY,
    CustomerStatus.DELETED
  ])('cliente com status %s: 409 com a MESMA mensagem', async (status) => {
    const { useCase, orders } = build({ customer: makeCustomer({ status }) })
    const err = await useCase.execute(principal, 'brinco').catch((e) => e)
    expect(err).toBeInstanceOf(ProfileIncompleteException)
    expect(err.message).toBe('Complete seu cadastro para continuar.')
    expect(orders.routeAndCreate).not.toHaveBeenCalled()
  })

  it('modelo não visível no catálogo: 404, sem criar order', async () => {
    const { useCase, orders, catalog } = build({ visible: false })
    await expect(useCase.execute(principal, 'sumiu')).rejects.toBeInstanceOf(
      NotFoundException
    )
    expect(catalog.findBySlug).toHaveBeenCalledWith('sumiu')
    expect(orders.routeAndCreate).not.toHaveBeenCalled()
  })

  it('o perfil é checado antes do catálogo (não revela peça a quem não completou o cadastro)', async () => {
    const { useCase, catalog } = build({ customer: null })
    await useCase.execute(principal, 'brinco').catch(() => undefined)
    expect(catalog.findBySlug).not.toHaveBeenCalled()
  })

  it('revendedora escolhida: wa.me com o telefone dela (DDI 55) e assignedTo RESELLER', async () => {
    const { useCase, orders } = build()
    const res = await useCase.execute(principal, 'brinco')
    expect(res.assignedTo).toBe('RESELLER')
    expect(res.code).toBe('K7M2QX')
    expect(res.waUrl.startsWith('https://wa.me/5521988887777?text=')).toBe(true)
    const text = decodeURIComponent(res.waUrl.split('?text=')[1])
    expect(text).toContain('*Brinco Lua*')
    expect(text).toContain('K7M2QX')
    expect(orders.routeAndCreate).toHaveBeenCalledWith({
      customerId: expect.any(String),
      productModelId: 'model-1',
      customerCoords: { lat: -23.55, lng: -46.63 },
      radiusKm: 30,
      tieBandKm: 1,
      idempotencyWindowMs: ORDER_IDEMPOTENCY_WINDOW_MS
    })
    expect(ORDER_IDEMPOTENCY_WINDOW_MS).toBe(600_000)
  })

  it('a mensagem não leva dado pessoal da cliente', async () => {
    const { useCase } = build()
    const res = await useCase.execute(principal, 'brinco')
    const text = decodeURIComponent(res.waUrl.split('?text=')[1])
    for (const dado of [
      'Maria',
      '11987654321',
      '***',
      '01001000',
      'x@example'
    ]) {
      expect(text).not.toContain(dado)
    }
  })

  it('order da administração: usa o WhatsApp do site_settings e assignedTo ADMIN', async () => {
    const { useCase } = build({
      routed: {
        order: makeOrder({ resellerId: null, code: 'ZZ99AA' }),
        resellerPhone: null
      }
    })
    const res = await useCase.execute(principal, 'brinco')
    expect(res.assignedTo).toBe('ADMIN')
    expect(res.waUrl.startsWith('https://wa.me/5511900000000?text=')).toBe(true)
  })

  it('telefone da revendedora inválido: cai para a administração', async () => {
    const { useCase } = build({ routed: { resellerPhone: '12345' } })
    const res = await useCase.execute(principal, 'brinco')
    expect(res.assignedTo).toBe('ADMIN')
    expect(res.waUrl.startsWith('https://wa.me/5511900000000?')).toBe(true)
  })

  it('cliente sem CEP (sem coordenadas): manda coordenadas nulas (vai para a administração)', async () => {
    const { useCase, orders } = build({
      customer: makeCustomer({ lat: null, lng: null })
    })
    await useCase.execute(principal, 'brinco')
    expect(orders.routeAndCreate).toHaveBeenCalledWith(
      expect.objectContaining({ customerCoords: null })
    )
  })

  it('coordenada 0 é válida (não confunde com ausência)', async () => {
    const { useCase, orders } = build({
      customer: makeCustomer({ lat: 0, lng: 0 })
    })
    await useCase.execute(principal, 'brinco')
    expect(orders.routeAndCreate).toHaveBeenCalledWith(
      expect.objectContaining({ customerCoords: { lat: 0, lng: 0 } })
    )
  })

  it('raio, faixa e WhatsApp são lidos do banco a CADA pedido (sem cache)', async () => {
    const { useCase, orders, siteSettings } = build()
    await useCase.execute(principal, 'brinco')
    siteSettings.get.mockResolvedValue({
      adminWhatsapp: '5511911111111',
      radiusKm: 80,
      tieBandKm: 2.5
    })
    await useCase.execute(principal, 'brinco')
    expect(siteSettings.get).toHaveBeenCalledTimes(2)
    expect(orders.routeAndCreate).toHaveBeenLastCalledWith(
      expect.objectContaining({ radiusKm: 80, tieBandKm: 2.5 })
    )
  })

  it('pedido repetido (order reaproveitado): mesmo code e mesma URL', async () => {
    const order = makeOrder({ code: 'K7M2QX' })
    const { useCase } = build({
      routed: { order, reused: false, resellerPhone: '(21) 98888-7777' }
    })
    const first = await useCase.execute(principal, 'brinco')
    const again = build({
      routed: { order, reused: true, resellerPhone: '(21) 98888-7777' }
    })
    const second = await again.useCase.execute(principal, 'brinco')
    expect(second).toEqual(first)
  })

  it('a resposta tem EXATAMENTE code, waUrl e assignedTo e nenhuma chave proibida', async () => {
    for (const routed of [
      { resellerPhone: '(21) 98888-7777' },
      {
        order: makeOrder({ resellerId: null }),
        resellerPhone: null as string | null
      }
    ]) {
      const { useCase } = build({ routed })
      const res = await useCase.execute(principal, 'brinco')
      const json = JSON.parse(JSON.stringify(res))
      expect(Object.keys(json).sort()).toEqual(['assignedTo', 'code', 'waUrl'])
      const keys = collectKeys(json)
      expect(FORBIDDEN_KEYS.filter((k) => keys.has(k))).toEqual([])
    }
  })

  it('o número cru da revendedora só aparece dentro do waUrl', async () => {
    const { useCase } = build()
    const res = await useCase.execute(principal, 'brinco')
    const { waUrl, ...resto } = JSON.parse(JSON.stringify(res))
    expect(waUrl).toContain('5521988887777')
    expect(JSON.stringify(resto)).not.toContain('88887777')
  })
})
