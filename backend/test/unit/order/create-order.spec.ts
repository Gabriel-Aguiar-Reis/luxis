import { BadRequestException, ConflictException } from '@nestjs/common'
import {
  CreateOrderUseCase,
  ItemsUnavailableException,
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

  const ONE = [{ slug: 'brinco', quantity: 1 }]

  const build = (
    over: {
      customer?: ReturnType<typeof makeCustomer> | null
      /** slugs que existem como modelo (padrão: brinco e anel) */
      known?: string[]
      /** ids de modelo que a cotação recusa */
      unavailable?: string[]
      routed?: {
        reused?: boolean
        order?: ReturnType<typeof makeOrder>
        resellerPhone?: string | null
      }
      settings?: Partial<typeof SETTINGS>
      /** o repositório devolve os modelos em ordem inversa à pedida (a consulta não tem ORDER BY) */
      reverseModels?: boolean
      /** promoção que a cotação aplica: `quantity` peças a `unitPrice`, o resto a preço normal */
      promo?: Record<
        string,
        {
          quantity: number
          unitPrice: string
          promotionId: string
          targetId: string
        }
      >
    } = {}
  ) => {
    const customers = {
      findByCognitoSub: jest
        .fn()
        .mockResolvedValue(
          over.customer === undefined ? makeCustomer() : over.customer
        )
    }
    const MODELS: Record<string, { modelId: string; name: string }> = {
      brinco: { modelId: 'model-brinco', name: 'Brinco Lua' },
      anel: { modelId: 'model-anel', name: 'Anel Sol' }
    }
    const known = over.known ?? ['brinco', 'anel']
    const orders = {
      findModelsBySlugs: jest
        .fn()
        .mockImplementation(async (slugs: string[]) => {
          const found = slugs
            .filter((slug) => known.includes(slug) && MODELS[slug])
            .map((slug) => ({ slug, ...MODELS[slug] }))
          return over.reverseModels ? found.reverse() : found
        }),
      routeAndCreate: jest.fn().mockResolvedValue({
        order: over.routed?.order ?? makeOrder({ code: 'K7M2QX' }),
        reused: over.routed?.reused ?? false,
        resellerPhone:
          over.routed?.resellerPhone === undefined
            ? '(21) 98888-7777'
            : over.routed.resellerPhone
      })
    }
    const pricing = {
      // o preço é só do servidor: 10,00 por modelo, e `unavailable` conforme o teste
      quoteForCheckout: jest
        .fn()
        .mockImplementation(
          async (lines: { productModelId: string; quantity: number }[]) => ({
            lines: lines
              .filter(
                (l) => !(over.unavailable ?? []).includes(l.productModelId)
              )
              .flatMap((l) => {
                const promo = over.promo?.[l.productModelId]
                const base = {
                  basePrice: '10.00',
                  promotionId: null,
                  promotionTargetId: null
                }
                if (!promo) return [{ ...l, unitPrice: '10.00', ...base }]
                const rest = l.quantity - promo.quantity
                return [
                  {
                    ...l,
                    quantity: promo.quantity,
                    unitPrice: promo.unitPrice,
                    basePrice: '10.00',
                    promotionId: promo.promotionId,
                    promotionTargetId: promo.targetId
                  },
                  ...(rest > 0
                    ? [{ ...l, quantity: rest, unitPrice: '10.00', ...base }]
                    : [])
                ]
              }),
            unavailable: (over.unavailable ?? []).filter((id) =>
              lines.some((l) => l.productModelId === id)
            )
          })
        )
    }
    const settings = { ...SETTINGS, ...over.settings }
    const siteSettings = { get: jest.fn().mockResolvedValue(settings) }
    const useCase = new CreateOrderUseCase(
      customers as never,
      siteSettings as never,
      orders as never,
      pricing as never
    )
    return { useCase, customers, orders, pricing, siteSettings }
  }

  it('cliente sem perfil criado: 409 PROFILE_INCOMPLETE com mensagem genérica', async () => {
    const { useCase, orders } = build({ customer: null })
    const err = await useCase.execute(principal, ONE).catch((e) => e)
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
    const err = await useCase.execute(principal, ONE).catch((e) => e)
    expect(err).toBeInstanceOf(ProfileIncompleteException)
    expect(err.message).toBe('Complete seu cadastro para continuar.')
    expect(orders.routeAndCreate).not.toHaveBeenCalled()
  })

  it('o perfil é checado antes da cotação (não revela peça a quem não completou o cadastro)', async () => {
    const { useCase, orders, pricing } = build({ customer: null })
    await useCase.execute(principal, ONE).catch(() => undefined)
    expect(orders.findModelsBySlugs).not.toHaveBeenCalled()
    expect(pricing.quoteForCheckout).not.toHaveBeenCalled()
  })

  it('preço enviado no corpo é ignorado (corpo com unitPrice não altera o preço gravado)', async () => {
    const { useCase, orders } = build()
    const body = [
      { slug: 'brinco', quantity: 2, unitPrice: '0.01', price: 1 }
    ] as never
    await useCase.execute(principal, body)
    expect(orders.routeAndCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        lines: [
          {
            productModelId: 'model-brinco',
            quantity: 2,
            unitPrice: '10.00',
            basePrice: '10.00',
            promotionId: null,
            promotionTargetId: null
          }
        ]
      })
    )
  })

  it('slug repetido é somado antes do limite de 20', async () => {
    const { useCase, orders } = build()
    await useCase.execute(principal, [
      { slug: 'brinco', quantity: 10 },
      { slug: 'anel', quantity: 1 },
      { slug: 'brinco', quantity: 10 }
    ])
    expect(orders.routeAndCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        lines: [
          {
            productModelId: 'model-brinco',
            quantity: 20,
            unitPrice: '10.00',
            basePrice: '10.00',
            promotionId: null,
            promotionTargetId: null
          },
          {
            productModelId: 'model-anel',
            quantity: 1,
            unitPrice: '10.00',
            basePrice: '10.00',
            promotionId: null,
            promotionTargetId: null
          }
        ]
      })
    )
    const over = build()
    const err = await over.useCase
      .execute(principal, [
        { slug: 'brinco', quantity: 15 },
        { slug: 'brinco', quantity: 6 }
      ])
      .catch((e) => e)
    expect(err).toBeInstanceOf(BadRequestException)
    expect(over.orders.routeAndCreate).not.toHaveBeenCalled()
  })

  it.each([0, -1, 1.5, 21])('quantidade %s dá 400', async (quantity) => {
    const { useCase, orders } = build()
    const err = await useCase
      .execute(principal, [{ slug: 'brinco', quantity }])
      .catch((e) => e)
    expect(err).toBeInstanceOf(BadRequestException)
    expect(err.getStatus()).toBe(400)
    expect(orders.routeAndCreate).not.toHaveBeenCalled()
  })

  it('mais de 20 itens dá 400', async () => {
    const { useCase, orders } = build()
    const items = Array.from({ length: 21 }, (_, i) => ({
      slug: `peca-${i}`,
      quantity: 1
    }))
    const err = await useCase.execute(principal, items).catch((e) => e)
    expect(err).toBeInstanceOf(BadRequestException)
    expect(orders.routeAndCreate).not.toHaveBeenCalled()
  })

  it('modelo fora do catálogo ou com preço 0 dá 409 ITEMS_UNAVAILABLE com unavailableSlugs', async () => {
    const { useCase, orders } = build({
      known: ['brinco'],
      unavailable: ['model-brinco']
    })
    const err = await useCase
      .execute(principal, [
        { slug: 'brinco', quantity: 1 },
        { slug: 'sumiu', quantity: 1 }
      ])
      .catch((e) => e)
    expect(err).toBeInstanceOf(ItemsUnavailableException)
    expect(err).toBeInstanceOf(ConflictException)
    expect(err.getStatus()).toBe(409)
    expect(err.name).toBe('ITEMS_UNAVAILABLE')
    expect(err.unavailableSlugs).toEqual(['brinco', 'sumiu'])
    expect(orders.routeAndCreate).not.toHaveBeenCalled()
  })

  it('slug sem modelo sozinho também é indisponível', async () => {
    const { useCase } = build({ known: [] })
    const err = await useCase.execute(principal, ONE).catch((e) => e)
    expect(err.unavailableSlugs).toEqual(['brinco'])
  })

  it('revendedora escolhida: wa.me com o telefone dela (DDI 55) e assignedTo RESELLER', async () => {
    const { useCase, orders } = build()
    const res = await useCase.execute(principal, ONE)
    expect(res.assignedTo).toBe('RESELLER')
    expect(res.code).toBe('K7M2QX')
    expect(res.waUrl.startsWith('https://wa.me/5521988887777?text=')).toBe(true)
    const text = decodeURIComponent(res.waUrl.split('?text=')[1])
    expect(text).toContain('1x Brinco Lua')
    expect(text).toContain('K7M2QX')
    expect(orders.routeAndCreate).toHaveBeenCalledWith({
      customerId: expect.any(String),
      lines: [
        {
          productModelId: 'model-brinco',
          quantity: 1,
          unitPrice: '10.00',
          basePrice: '10.00',
          promotionId: null,
          promotionTargetId: null
        }
      ],
      customerCoords: { lat: -23.55, lng: -46.63 },
      radiusKm: 30,
      tieBandKm: 1,
      idempotencyWindowMs: ORDER_IDEMPOTENCY_WINDOW_MS
    })
    expect(ORDER_IDEMPOTENCY_WINDOW_MS).toBe(600_000)
  })

  it('a mensagem e as linhas do pedido seguem a ordem do carrinho, mesmo com o repositório devolvendo outra', async () => {
    const { useCase, orders } = build({ reverseModels: true })
    const res = await useCase.execute(principal, [
      { slug: 'anel', quantity: 1 },
      { slug: 'brinco', quantity: 2 },
      { slug: 'anel', quantity: 1 }
    ])
    const text = decodeURIComponent(res.waUrl.split('?text=')[1])
    expect(text.indexOf('2x Anel Sol')).toBeGreaterThan(-1)
    expect(text.indexOf('2x Anel Sol')).toBeLessThan(
      text.indexOf('2x Brinco Lua')
    )
    expect(
      orders.routeAndCreate.mock.calls[0][0].lines.map(
        (l: { productModelId: string }) => l.productModelId
      )
    ).toEqual(['model-anel', 'model-brinco'])
  })

  it('a mensagem não leva dado pessoal da cliente', async () => {
    const { useCase } = build()
    const res = await useCase.execute(principal, ONE)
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
    const res = await useCase.execute(principal, ONE)
    expect(res.assignedTo).toBe('ADMIN')
    expect(res.waUrl.startsWith('https://wa.me/5511900000000?text=')).toBe(true)
  })

  it('telefone da revendedora inválido: cai para a administração', async () => {
    const { useCase } = build({ routed: { resellerPhone: '12345' } })
    const res = await useCase.execute(principal, ONE)
    expect(res.assignedTo).toBe('ADMIN')
    expect(res.waUrl.startsWith('https://wa.me/5511900000000?')).toBe(true)
  })

  it('cliente sem CEP (sem coordenadas): manda coordenadas nulas (vai para a administração)', async () => {
    const { useCase, orders } = build({
      customer: makeCustomer({ lat: null, lng: null })
    })
    await useCase.execute(principal, ONE)
    expect(orders.routeAndCreate).toHaveBeenCalledWith(
      expect.objectContaining({ customerCoords: null })
    )
  })

  it('coordenada 0 é válida (não confunde com ausência)', async () => {
    const { useCase, orders } = build({
      customer: makeCustomer({ lat: 0, lng: 0 })
    })
    await useCase.execute(principal, ONE)
    expect(orders.routeAndCreate).toHaveBeenCalledWith(
      expect.objectContaining({ customerCoords: { lat: 0, lng: 0 } })
    )
  })

  it('raio, faixa e WhatsApp são lidos do banco a CADA pedido (sem cache)', async () => {
    const { useCase, orders, siteSettings } = build()
    await useCase.execute(principal, ONE)
    siteSettings.get.mockResolvedValue({
      adminWhatsapp: '5511911111111',
      radiusKm: 80,
      tieBandKm: 2.5
    })
    await useCase.execute(principal, ONE)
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
    const first = await useCase.execute(principal, ONE)
    const again = build({
      routed: { order, reused: true, resellerPhone: '(21) 98888-7777' }
    })
    const second = await again.useCase.execute(principal, ONE)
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
      const res = await useCase.execute(principal, ONE)
      const json = JSON.parse(JSON.stringify(res))
      expect(Object.keys(json).sort()).toEqual(['assignedTo', 'code', 'waUrl'])
      const keys = collectKeys(json)
      expect(FORBIDDEN_KEYS.filter((k) => keys.has(k))).toEqual([])
    }
  })

  it('o número cru da revendedora só aparece dentro do waUrl', async () => {
    const { useCase } = build()
    const res = await useCase.execute(principal, ONE)
    const { waUrl, ...resto } = JSON.parse(JSON.stringify(res))
    expect(waUrl).toContain('5521988887777')
    expect(JSON.stringify(resto)).not.toContain('88887777')
  })

  describe('promoções', () => {
    const PROMO = {
      'model-brinco': {
        quantity: 2,
        unitPrice: '6.00',
        promotionId: 'promo-1',
        targetId: 'target-1'
      }
    }

    it('grava unitPrice promocional, basePrice, promotionId e promotionTargetId', async () => {
      const { useCase, orders } = build({ promo: PROMO })
      await useCase.execute(principal, [{ slug: 'brinco', quantity: 2 }])
      expect(orders.routeAndCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          lines: [
            {
              productModelId: 'model-brinco',
              quantity: 2,
              unitPrice: '6.00',
              basePrice: '10.00',
              promotionId: 'promo-1',
              promotionTargetId: 'target-1'
            }
          ]
        })
      )
    })

    it('quantidade acima do que resta vira dois itens do mesmo modelo, e o WhatsApp lista o modelo uma vez com a soma e sem valores', async () => {
      const { useCase, orders } = build({ promo: PROMO })
      const dto = await useCase.execute(principal, [
        { slug: 'brinco', quantity: 5 }
      ])
      const call = orders.routeAndCreate.mock.calls[0][0]
      expect(call.lines).toHaveLength(2)
      expect(call.lines.map((l: { quantity: number }) => l.quantity)).toEqual([
        2, 3
      ])
      expect(call.lines[1].promotionId).toBeNull()
      const text = decodeURIComponent(dto.waUrl.split('?text=')[1])
      expect(text).toContain('5x Brinco Lua')
      expect(text.match(/Brinco Lua/g)).toHaveLength(1)
      expect(text).not.toContain('R$')
      expect(text).not.toContain('6.00')
    })
  })
})
