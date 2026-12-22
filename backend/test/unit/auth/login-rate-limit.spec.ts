import { UnauthorizedException } from '@nestjs/common'
import { APP_GUARD } from '@nestjs/core'
import {
  FastifyAdapter,
  NestFastifyApplication
} from '@nestjs/platform-fastify'
import { Test } from '@nestjs/testing'
import { ThrottlerModule } from '@nestjs/throttler'
import { ApprovePasswordResetRequestUseCase } from '@/modules/auth/application/use-cases/approve-password-reset-request.use-case'
import { ListPasswordResetRequestsUseCase } from '@/modules/auth/application/use-cases/list-password-reset-requests.use-case'
import { RejectPasswordResetRequestUseCase } from '@/modules/auth/application/use-cases/reject-password-reset-request.use-case'
import { RequestPasswordResetUseCase } from '@/modules/auth/application/use-cases/request-password-reset.use-case'
import { ResetPasswordUseCase } from '@/modules/auth/application/use-cases/reset-password.use-case'
import { AuthService } from '@/modules/auth/application/services/auth.service'
import { AuthController } from '@/modules/auth/presentation/auth.controller'
import { AppConfigService } from '@/shared/config/app-config.service'
import { JwtAuthGuard } from '@/shared/infra/auth/guards/jwt-auth.guard'
import { PoliciesGuard } from '@/shared/infra/auth/guards/policies.guard'
import { ClientIpThrottlerGuard } from '@/shared/infra/http/client-ip-throttler.guard'
import { ClientIpService } from '@/shared/infra/http/client-ip.service'
import { CustomLogger } from '@/shared/infra/logging/logger.service'

// O painel é um proxy: todas as chamadas chegam ao backend pelo mesmo IP. O
// limite de 5/min do login precisa valer por cliente (cabeçalhos do proxy).
const SECRET = 'segredo-sintetico-do-proxy'

describe('limite do login do painel por cliente', () => {
  let app: NestFastifyApplication
  const savedLimit = process.env.AUTH_THROTTLE_LIMIT

  beforeEach(async () => {
    delete process.env.AUTH_THROTTLE_LIMIT
    const unused = [
      RequestPasswordResetUseCase,
      ListPasswordResetRequestsUseCase,
      ApprovePasswordResetRequestUseCase,
      RejectPasswordResetRequestUseCase,
      ResetPasswordUseCase
    ].map((provide) => ({ provide, useValue: {} }))

    const moduleRef = await Test.createTestingModule({
      imports: [ThrottlerModule.forRoot([{ ttl: 60_000, limit: 100_000 }])],
      controllers: [AuthController],
      providers: [
        ...unused,
        {
          provide: AuthService,
          useValue: {
            login: () => Promise.reject(new UnauthorizedException())
          }
        },
        { provide: CustomLogger, useValue: { log: () => undefined } },
        {
          provide: AppConfigService,
          useValue: { getSiteProxySecret: () => SECRET }
        },
        ClientIpService,
        { provide: APP_GUARD, useClass: ClientIpThrottlerGuard }
      ]
    })
      // Guards das rotas de administração, que este teste não chama.
      .overrideGuard(JwtAuthGuard)
      .useValue({ canActivate: () => false })
      .overrideGuard(PoliciesGuard)
      .useValue({ canActivate: () => false })
      .compile()

    app = moduleRef.createNestApplication<NestFastifyApplication>(
      new FastifyAdapter()
    )
    await app.init()
    await app.getHttpAdapter().getInstance().ready()
  })

  afterEach(async () => {
    await app.close()
    if (savedLimit !== undefined) process.env.AUTH_THROTTLE_LIMIT = savedLimit
  })

  const login = async (ip: string, secret = SECRET) =>
    (
      await app.inject({
        method: 'POST',
        url: '/auth/login',
        headers: {
          'x-luxis-proxy-secret': secret,
          'x-luxis-client-ip': ip
        },
        payload: { email: 'sonda@example.com', password: 'qualquer' }
      })
    ).statusCode

  const attempts = async (n: number, ip: string, secret?: string) => {
    const codes: number[] = []
    for (let i = 0; i < n; i++) codes.push(await login(ip, secret))
    return codes
  }

  it('o mesmo IP é barrado depois de 5 e outro IP tem cota própria', async () => {
    expect(await attempts(6, '1.1.1.1')).toEqual([401, 401, 401, 401, 401, 429])
    expect(await login('2.2.2.2')).toBe(401)
  })

  it('segredo errado cai no IP da conexão: trocar o IP informado não ajuda', async () => {
    await attempts(5, '1.1.1.1', 'errado')
    expect(await login('3.3.3.3', 'errado')).toBe(429)
  })
})
