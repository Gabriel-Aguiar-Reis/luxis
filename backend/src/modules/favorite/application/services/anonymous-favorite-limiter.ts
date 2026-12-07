import { Injectable } from '@nestjs/common'
import {
  AuthRateLimiter,
  RateLimitResult
} from '@/modules/customer-auth/application/services/auth-rate-limiter'

/** Máximo de avisos anônimos por IP por dia (além do `@Throttle` por minuto). */
export const ANON_FAVORITES_PER_IP_PER_DAY = 300
const DAY_MS = 86_400_000

/**
 * Teto diário por IP para o contador anônimo não ser inflado à mão trocando
 * `visitorId` (cada UUID novo ganharia mais 100 vagas). Só em memória: a chave
 * é um hash com sal do processo, o IP nunca é gravado nem aparece em log.
 */
@Injectable()
export class AnonymousFavoriteLimiter {
  constructor(private readonly limiter: AuthRateLimiter) {}

  consume(ip: string): RateLimitResult {
    return this.limiter.consume(
      this.limiter.key('anon-favorite-day', ip, undefined),
      ANON_FAVORITES_PER_IP_PER_DAY,
      DAY_MS
    )
  }
}
