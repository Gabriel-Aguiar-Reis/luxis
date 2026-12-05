// O harness vem primeiro: ele troca o ConfigModule real (que valida o ambiente) por um simulado.
import {
  INTERNAL_SECRET,
  SITE_ORIGIN,
  makeConfig
} from '../customer-auth/harness'
import fastifyCookie from '@fastify/cookie'
import { ValidationPipe } from '@nestjs/common'
import { APP_GUARD, HttpAdapterHost } from '@nestjs/core'
import { JwtModule, JwtService } from '@nestjs/jwt'
import { PassportModule } from '@nestjs/passport'
import {
  FastifyAdapter,
  NestFastifyApplication
} from '@nestjs/platform-fastify'
import { Test } from '@nestjs/testing'
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler'
import { randomUUID } from 'crypto'
import { CATALOG_QUERY_REPOSITORY } from '@/modules/catalog/domain/repositories/catalog-query.repository'
import { CustomerAuthModule } from '@/modules/customer-auth/customer-auth.module'
import { CreateLeadUseCase } from '@/modules/lead/application/use-cases/create-lead.use-case'
import { GetLeadPageUseCase } from '@/modules/lead/application/use-cases/get-lead-page.use-case'
import { GetMyLeadsUseCase } from '@/modules/lead/application/use-cases/get-my-leads.use-case'
import { MarkLeadWaOpenedUseCase } from '@/modules/lead/application/use-cases/mark-lead-wa-opened.use-case'
import { UpdateLeadStatusUseCase } from '@/modules/lead/application/use-cases/update-lead-status.use-case'
import { LEAD_REPOSITORY } from '@/modules/lead/domain/repositories/lead.repository'
import { LeadStatus } from '@/modules/lead/domain/enums/lead-status.enum'
import { LeadController } from '@/modules/lead/presentation/lead.controller'
import { PublicLeadController } from '@/modules/lead/presentation/public-lead.controller'
import { Role } from '@/modules/user/domain/enums/user-role.enum'
import { AppConfigService } from '@/shared/config/app-config.service'
import { CaslAbilityFactory } from '@/shared/infra/auth/casl/casl-ability.factory'
import { LeadCaslRule } from '@/shared/infra/auth/casl/rules/lead.rules'
import { JwtStrategy } from '@/shared/infra/auth/jwt/jwt.strategy'
import { COGNITO_PORT } from '@/shared/infra/cognito/cognito.port'
import { FakeCognitoAdapter } from '@/shared/infra/cognito/fake-cognito.adapter'
import { GlobalExceptionFilter } from '@/shared/infra/filters/http-exceptions.filter'
import { collectKeys, makeCustomer, makeLead, SETTINGS } from './lead-fixtures'

/** Rotas de lead com os guards, o ValidationPipe e o filtro de erro REAIS. */
describe('leads: HTTP (guards, validação e formato dos erros)', () => {
  let app: NestFastifyApplication
  let cognito: FakeCognitoAdapter
  let jwt: JwtService

  const resellerId = randomUUID()
  const otherResellerId = randomUUID()
  const lead = makeLead({ resellerId, code: 'K7M2QX' })
  let customerStatusActive = true

  const leads = {
    findModelIdBySlug: jest.fn().mockResolvedValue('model-1'),
    routeAndCreate: jest.fn().mockImplementation(async () => ({
      lead,
      reused: false,
      resellerPhone: '(21) 98888-7777'
    })),
    markWaOpened: jest
      .fn()
      .mockImplementation(async (code: string) => code === 'K7M2QX'),
    findById: jest
      .fn()
      .mockImplementation(async (id: string) => (id === lead.id ? lead : null)),
    transition: jest
      .fn()
      .mockImplementation(async (id, _f, to) => makeLead({ id, status: to })),
    pageForReseller: jest.fn().mockResolvedValue({ items: [], total: 0 }),
    pageForAdmin: jest.fn().mockResolvedValue({ items: [], total: 0 })
  }
  const portfolio = { addCustomerOnLeadHandled: jest.fn() }

  const internal = (role: Role, id: string = randomUUID()) =>
    jwt.sign({
      sub: id,
      email: `${role}@example.com`,
      role,
      status: 'ACTIVE',
      name: role
    })

  beforeAll(async () => {
    const config = makeConfig({ env: 'production' })
    // o ConfigModule simulado do harness entrega esta configuração
    ;(globalThis as any).__customerAuthTestConfig = config
    cognito = new FakeCognitoAdapter()
    const moduleRef = await Test.createTestingModule({
      imports: [
        CustomerAuthModule,
        ThrottlerModule.forRoot([{ ttl: 60_000, limit: 100_000 }]),
        PassportModule,
        JwtModule.register({ secret: INTERNAL_SECRET })
      ],
      controllers: [PublicLeadController, LeadController],
      providers: [
        JwtStrategy,
        CreateLeadUseCase,
        MarkLeadWaOpenedUseCase,
        GetMyLeadsUseCase,
        GetLeadPageUseCase,
        UpdateLeadStatusUseCase,
        { provide: AppConfigService, useValue: config },
        { provide: APP_GUARD, useClass: ThrottlerGuard },
        { provide: LEAD_REPOSITORY, useValue: leads },
        {
          provide: 'CustomerRepository',
          useValue: {
            findByCognitoSub: async () =>
              customerStatusActive
                ? makeCustomer()
                : makeCustomer({ status: 'PENDING_PROFILE' as never })
          }
        },
        {
          provide: CATALOG_QUERY_REPOSITORY,
          useValue: {
            findBySlug: async (slug: string) =>
              slug === 'brinco-lua' ? { slug, name: 'Brinco Lua' } : null
          }
        },
        {
          provide: 'SiteSettingsRepository',
          useValue: { get: async () => SETTINGS }
        },
        { provide: 'CustomerPortfolioService', useValue: portfolio },
        { provide: 'CASL_RULE_BUILDERS', useValue: [new LeadCaslRule()] },
        { provide: 'CaslAbilityFactory', useClass: CaslAbilityFactory }
      ]
    })
      .overrideProvider(COGNITO_PORT)
      .useValue(cognito)
      .compile()
    app = moduleRef.createNestApplication<NestFastifyApplication>(
      new FastifyAdapter({ trustProxy: true })
    )
    await app.register(fastifyCookie as never)
    app.useGlobalFilters(
      new GlobalExceptionFilter(config as never, app.get(HttpAdapterHost))
    )
    app.useGlobalPipes(
      new ValidationPipe({
        transform: true,
        whitelist: true,
        forbidNonWhitelisted: true
      })
    )
    await app.init()
    await app.getHttpAdapter().getInstance().ready()
    jwt = moduleRef.get(JwtService)
  })
  afterAll(() => app.close())
  beforeEach(() => {
    customerStatusActive = true
    jest.clearAllMocks()
  })

  const customerToken = () => cognito.issueAccessToken('sub-1', 'c@example.com')
  const post = (
    payload: unknown,
    headers: Record<string, string> = {},
    url = '/public/v1/leads'
  ) => app.inject({ method: 'POST', url, payload: payload as never, headers })

  describe('POST /public/v1/leads', () => {
    it('sem credencial: 401', async () => {
      const res = await post({ slug: 'brinco-lua' }, { origin: SITE_ORIGIN })
      expect(res.statusCode).toBe(401)
      expect(leads.routeAndCreate).not.toHaveBeenCalled()
    })

    it('token interno (admin/revendedora) não vale como cliente: 401', async () => {
      const res = await post(
        { slug: 'brinco-lua' },
        {
          origin: SITE_ORIGIN,
          authorization: `Bearer ${internal(Role.ADMIN)}`
        }
      )
      expect(res.statusCode).toBe(401)
    })

    it('cookie de sessão sem Origin (CSRF): 403', async () => {
      const res = await post(
        { slug: 'brinco-lua' },
        { cookie: `luxis_session=${customerToken()}` }
      )
      expect(res.statusCode).toBe(403)
      expect(leads.routeAndCreate).not.toHaveBeenCalled()
    })

    it('cookie com Origin de fora da lista: 403', async () => {
      const res = await post(
        { slug: 'brinco-lua' },
        {
          cookie: `luxis_session=${customerToken()}`,
          origin: 'https://malicioso.example.net'
        }
      )
      expect(res.statusCode).toBe(403)
    })

    it('cookie + Origin do site: 201 só com code, waUrl e assignedTo', async () => {
      const res = await post(
        { slug: 'brinco-lua' },
        { cookie: `luxis_session=${customerToken()}`, origin: SITE_ORIGIN }
      )
      expect(res.statusCode).toBe(201)
      const body = JSON.parse(res.body)
      expect(Object.keys(body).sort()).toEqual(['assignedTo', 'code', 'waUrl'])
      expect(body.code).toBe('K7M2QX')
      expect(body.waUrl).toMatch(/^https:\/\/wa\.me\/5521988887777\?text=/)
      const keys = collectKeys(body)
      for (const k of [
        'resellerId',
        'distanceKm',
        'lat',
        'lng',
        'name',
        'phone'
      ]) {
        expect(keys.has(k)).toBe(false)
      }
    })

    it('Bearer (app) dispensa Origin: 201', async () => {
      const res = await post(
        { slug: 'brinco-lua' },
        { authorization: `Bearer ${customerToken()}` }
      )
      expect(res.statusCode).toBe(201)
    })

    it('perfil incompleto: 409 com error PROFILE_INCOMPLETE e mensagem genérica', async () => {
      customerStatusActive = false
      const res = await post(
        { slug: 'brinco-lua' },
        { authorization: `Bearer ${customerToken()}` }
      )
      expect(res.statusCode).toBe(409)
      const body = JSON.parse(res.body)
      expect(body.error).toBe('PROFILE_INCOMPLETE')
      expect(body.message).toBe('Complete seu cadastro para continuar.')
    })

    it('peça fora do catálogo: 404', async () => {
      const res = await post(
        { slug: 'nao-existe' },
        { authorization: `Bearer ${customerToken()}` }
      )
      expect(res.statusCode).toBe(404)
    })

    it.each([
      [{}],
      [{ slug: '' }],
      [{ slug: 'Tem Espaço' }],
      [{ slug: 'a'.repeat(81) }],
      [{ slug: 123 }],
      [{ slug: 'brinco-lua', resellerId: randomUUID() }],
      [{ slug: 'brinco-lua', modelId: randomUUID() }]
    ])(
      'corpo inválido %j: 400 (nada vai para o roteamento)',
      async (payload) => {
        const res = await post(payload, {
          authorization: `Bearer ${customerToken()}`
        })
        expect(res.statusCode).toBe(400)
        expect(leads.routeAndCreate).not.toHaveBeenCalled()
      }
    )
  })

  describe('PATCH /public/v1/leads/:code/wa-opened', () => {
    const patch = (code: string, headers: Record<string, string>) =>
      app.inject({
        method: 'PATCH',
        url: `/public/v1/leads/${code}/wa-opened`,
        headers
      })

    it('sem credencial: 401; cookie sem Origin: 403', async () => {
      expect((await patch('K7M2QX', { origin: SITE_ORIGIN })).statusCode).toBe(
        401
      )
      expect(
        (
          await patch('K7M2QX', {
            cookie: `luxis_session=${customerToken()}`
          })
        ).statusCode
      ).toBe(403)
    })

    it('dona do lead: 204 sem corpo; outro código: 404', async () => {
      const headers = { authorization: `Bearer ${customerToken()}` }
      const ok = await patch('K7M2QX', headers)
      expect(ok.statusCode).toBe(204)
      expect(ok.body).toBe('')
      expect((await patch('ZZ99AA', headers)).statusCode).toBe(404)
      expect((await patch("x'--", headers)).statusCode).toBe(404)
    })
  })

  describe('rotas internas', () => {
    const get = (url: string, token?: string) =>
      app.inject({
        method: 'GET',
        url,
        headers: token ? { authorization: `Bearer ${token}` } : {}
      })
    const patchStatus = (id: string, body: unknown, token?: string) =>
      app.inject({
        method: 'PATCH',
        url: `/leads/${id}/status`,
        payload: body as never,
        headers: token ? { authorization: `Bearer ${token}` } : {}
      })

    it('sem token: 401; token de CLIENTE não vale: 401', async () => {
      expect((await get('/leads/my')).statusCode).toBe(401)
      expect((await get('/leads/my', customerToken())).statusCode).toBe(401)
      expect((await get('/leads/page', customerToken())).statusCode).toBe(401)
    })

    it('GET /leads/my: revendedora 200 (consulta só pelo id dela); assistente 403', async () => {
      const res = await get(
        '/leads/my?page=2&limit=5',
        internal(Role.RESELLER, resellerId)
      )
      expect(res.statusCode).toBe(200)
      expect(leads.pageForReseller).toHaveBeenCalledWith(
        resellerId,
        2,
        5,
        undefined
      )
      expect(
        (await get('/leads/my', internal(Role.ASSISTANT))).statusCode
      ).toBe(403)
    })

    it('GET /leads/my: limite acima de 100 ou página inválida: 400', async () => {
      const t = internal(Role.RESELLER, resellerId)
      expect((await get('/leads/my?limit=101', t)).statusCode).toBe(400)
      expect((await get('/leads/my?page=0', t)).statusCode).toBe(400)
    })

    it('GET /leads/my: filtro de status repassado; status inválido 400', async () => {
      const t = internal(Role.RESELLER, resellerId)
      const ok = await get('/leads/my?status=SOLD', t)
      expect(ok.statusCode).toBe(200)
      expect(leads.pageForReseller).toHaveBeenCalledWith(
        resellerId,
        1,
        20,
        'SOLD'
      )
      expect((await get('/leads/my?status=XYZ', t)).statusCode).toBe(400)
    })

    it('GET /leads/my: resposta da revendedora não traz atribuição, distância nem coordenadas', async () => {
      leads.pageForReseller.mockResolvedValueOnce({
        total: 1,
        items: [
          {
            id: randomUUID(),
            code: 'AB23CD',
            productName: 'Brinco Lua',
            status: LeadStatus.NEW,
            createdAt: new Date(),
            customerName: 'Maria',
            customerPhone: '11987654321'
          }
        ]
      })
      const res = await get('/leads/my', internal(Role.RESELLER, resellerId))
      const keys = collectKeys(JSON.parse(res.body))
      for (const k of [
        'assignedBy',
        'assignedTo',
        'distanceKm',
        'lat',
        'lng',
        'cep',
        'email',
        'cpfMask'
      ]) {
        expect(keys.has(k)).toBe(false)
      }
    })

    it('GET /leads/my: revendedora não consegue usar search/sort (campos do admin: 400)', async () => {
      const t = internal(Role.RESELLER, resellerId)
      expect((await get('/leads/my?search=a', t)).statusCode).toBe(400)
    })

    it('GET /leads/page: search e sort válidos passam; inválidos 400', async () => {
      const t = internal(Role.ADMIN)
      const ok = await get('/leads/page?search=brinco&sort=status', t)
      expect(ok.statusCode).toBe(200)
      expect(leads.pageForAdmin).toHaveBeenCalledWith(
        expect.objectContaining({ search: 'brinco', sort: 'status' })
      )
      expect((await get('/leads/page?sort=id;DROP', t)).statusCode).toBe(400)
      expect(
        (await get(`/leads/page?search=${'a'.repeat(81)}`, t)).statusCode
      ).toBe(400)
      expect(
        (await get(`/leads/page?search=${'a'.repeat(80)}`, t)).statusCode
      ).toBe(200)
    })

    it('GET /leads/page: admin recebe assignedBy e distanceKm', async () => {
      leads.pageForAdmin.mockResolvedValueOnce({
        total: 1,
        items: [
          {
            id: randomUUID(),
            code: 'AB23CD',
            productName: 'Brinco Lua',
            status: LeadStatus.NEW,
            assignedTo: 'RESELLER',
            assignedBy: 'ROUND_ROBIN',
            distanceKm: 3.5,
            resellerId,
            resellerName: 'Rev',
            createdAt: new Date(),
            contactedAt: null,
            waOpenedAt: null,
            customerId: randomUUID(),
            customerName: 'Maria',
            customerEmail: null,
            customerCpfMask: null
          }
        ]
      })
      const res = await get('/leads/page', internal(Role.ADMIN))
      const item = JSON.parse(res.body).items[0]
      expect(item.assignedBy).toBe('ROUND_ROBIN')
      expect(item.distanceKm).toBe(3.5)
      const keys = collectKeys(JSON.parse(res.body))
      for (const k of ['lat', 'lng', 'cep', 'cpfHash', 'cpfCipher'])
        expect(keys.has(k)).toBe(false)
    })

    it('GET /leads/page: só administração (revendedora e assistente 403)', async () => {
      expect(
        (await get('/leads/page', internal(Role.RESELLER, resellerId)))
          .statusCode
      ).toBe(403)
      expect(
        (await get('/leads/page', internal(Role.ASSISTANT))).statusCode
      ).toBe(403)
      const ok = await get(
        `/leads/page?status=NEW&resellerId=${resellerId}&start=2026-12-01T00:00:00Z`,
        internal(Role.ADMIN)
      )
      expect(ok.statusCode).toBe(200)
      expect(leads.pageForAdmin).toHaveBeenCalledWith(
        expect.objectContaining({ status: 'NEW', resellerId })
      )
    })

    it('GET /leads/page: filtros inválidos: 400', async () => {
      const t = internal(Role.ADMIN)
      expect((await get('/leads/page?status=XYZ', t)).statusCode).toBe(400)
      expect((await get('/leads/page?resellerId=abc', t)).statusCode).toBe(400)
    })

    it('PATCH status: dona 200; outra revendedora 404 igual ao inexistente', async () => {
      const dona = internal(Role.RESELLER, resellerId)
      const ok = await patchStatus(lead.id, { status: 'CONTACTED' }, dona)
      expect(ok.statusCode).toBe(200)
      expect(JSON.parse(ok.body)).toEqual({
        id: lead.id,
        status: LeadStatus.CONTACTED
      })
      expect(portfolio.addCustomerOnLeadHandled).toHaveBeenCalledWith(
        resellerId,
        lead.customerId
      )

      const outra = internal(Role.RESELLER, otherResellerId)
      const alheio = await patchStatus(lead.id, { status: 'CONTACTED' }, outra)
      const inexistente = await patchStatus(
        randomUUID(),
        { status: 'CONTACTED' },
        outra
      )
      expect(alheio.statusCode).toBe(404)
      expect(inexistente.statusCode).toBe(404)
      expect(JSON.parse(alheio.body).message).toBe(
        JSON.parse(inexistente.body).message
      )
    })

    it('PATCH status: admin altera qualquer um; assistente 403', async () => {
      expect(
        (
          await patchStatus(
            lead.id,
            { status: 'CONTACTED' },
            internal(Role.ADMIN)
          )
        ).statusCode
      ).toBe(200)
      expect(
        (
          await patchStatus(
            lead.id,
            { status: 'CONTACTED' },
            internal(Role.ASSISTANT)
          )
        ).statusCode
      ).toBe(403)
    })

    it.each([['EXPIRED'], ['NEW'], ['XYZ'], [undefined]])(
      'PATCH status com %s no corpo: 400',
      async (status) => {
        const res = await patchStatus(
          lead.id,
          { status },
          internal(Role.RESELLER, resellerId)
        )
        expect(res.statusCode).toBe(400)
      }
    )

    it('PATCH status com id que não é uuid: 400', async () => {
      const res = await patchStatus(
        'nao-e-uuid',
        { status: 'CONTACTED' },
        internal(Role.RESELLER, resellerId)
      )
      expect(res.statusCode).toBe(400)
    })

    it('transição inválida: 409', async () => {
      const res = await patchStatus(
        lead.id,
        { status: 'SOLD' },
        internal(Role.RESELLER, resellerId)
      )
      expect(res.statusCode).toBe(409)
    })
  })
})
