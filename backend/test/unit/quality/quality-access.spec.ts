import 'reflect-metadata'
import {
  GUARDS_METADATA,
  METHOD_METADATA,
  PATH_METADATA
} from '@nestjs/common/constants'
import { Reflector } from '@nestjs/core'
import { readdirSync } from 'fs'
import { join } from 'path'
import { CHECK_POLICIES_KEY } from '@/shared/infra/auth/decorators/check-policies.decorator'
import { JwtAuthGuard } from '@/shared/infra/auth/guards/jwt-auth.guard'
import { PoliciesGuard } from '@/shared/infra/auth/guards/policies.guard'
import { ManageQualityPolicy } from '@/shared/infra/auth/policies/quality/manage-quality.policy'

type Ctor = { prototype: Record<string, unknown> }

// Todo arquivo *.controller.ts de presentation/ entra: controller novo é
// pego sem precisar lembrar de registrá-lo aqui.
const presentationDir = join(
  __dirname,
  '../../../src/modules/quality/presentation'
)
const controllers: Ctor[] = readdirSync(presentationDir)
  .filter((file) => file.endsWith('.controller.ts'))
  .flatMap((file) =>
    Object.entries(
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      require(join(presentationDir, file)) as Record<string, unknown>
    )
      .filter(([name]) => name.endsWith('Controller'))
      .map(([, value]) => value as Ctor)
  )

/** Rotas (métodos com @Get/@Post/...) de um controller. */
const routesOf = (controller: Ctor): string[] =>
  Object.getOwnPropertyNames(controller.prototype).filter(
    (name) =>
      name !== 'constructor' &&
      typeof controller.prototype[name] === 'function' &&
      Reflect.hasMetadata(METHOD_METADATA, controller.prototype[name] as object)
  )

describe('Controllers do módulo de qualidade: acesso', () => {
  const reflector = new Reflector()

  it('o módulo tem controllers e o de resumo por fornecedor está entre eles', () => {
    expect(controllers.length).toBeGreaterThanOrEqual(3)
    expect(
      controllers.map((c) => (c as unknown as { name: string }).name)
    ).toContain('SupplierQualityController')
  })

  it.each(
    controllers.map(
      (c) => [(c as unknown as { name: string }).name, c] as const
    )
  )('%s: JwtAuthGuard e PoliciesGuard no controller', (_name, controller) => {
    const guards = Reflect.getMetadata(GUARDS_METADATA, controller) as unknown[]
    expect(guards).toEqual(
      expect.arrayContaining([JwtAuthGuard, PoliciesGuard])
    )
    expect(Reflect.getMetadata(PATH_METADATA, controller)).toMatch(/^quality/)
  })

  it('toda rota de todo controller exige ManageQualityPolicy (rota nova sem política falha)', () => {
    const missing: string[] = []
    let total = 0
    for (const controller of controllers) {
      for (const route of routesOf(controller)) {
        total += 1
        const handler = controller.prototype[route] as () => unknown
        const policies = reflector.get<unknown[]>(CHECK_POLICIES_KEY, handler)
        const ok =
          Array.isArray(policies) &&
          policies.length > 0 &&
          policies.every((p) => p instanceof ManageQualityPolicy)
        if (!ok) {
          missing.push(
            `${(controller as unknown as { name: string }).name}.${route}`
          )
        }
      }
    }
    expect(total).toBeGreaterThanOrEqual(14)
    expect(missing).toEqual([])
  })
})
