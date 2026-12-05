import {
  Inject,
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit
} from '@nestjs/common'
import {
  LEAD_REPOSITORY,
  LeadRepository
} from '@/modules/lead/domain/repositories/lead.repository'
import { AppConfigService } from '@/shared/config/app-config.service'

/** Lead NEW sem andamento há mais que isto vira EXPIRED. */
export const LEAD_EXPIRE_AFTER_DAYS = 14
/** Leads são apagados após este prazo (ADR-4b; consta na política de privacidade). */
export const LEAD_RETENTION_MONTHS = 24
const FIRST_RUN_DELAY_MS = 60_000
const DAY_MS = 86_400_000

/**
 * Rotina diária de retenção: expira leads NEW com mais de 14 dias e APAGA os
 * com mais de 24 meses. Mesmo desenho da rotina de contas não confirmadas
 * (`setInterval` no `onModuleInit`, primeira execução 1 min depois de subir),
 * ligada por `LEAD_RETENTION_ENABLED` (padrão: só em produção). O log só tem
 * contagens.
 */
@Injectable()
export class LeadRetentionService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(LeadRetentionService.name)
  private first?: NodeJS.Timeout
  private daily?: NodeJS.Timeout

  constructor(
    @Inject(LEAD_REPOSITORY) private readonly leads: LeadRepository,
    private readonly config: AppConfigService
  ) {}

  onModuleInit() {
    if (!this.config.isLeadRetentionEnabled()) return
    const tick = () => void this.safeRun()
    this.first = setTimeout(() => {
      tick()
      this.daily = setInterval(tick, DAY_MS)
      this.daily.unref()
    }, FIRST_RUN_DELAY_MS)
    this.first.unref()
  }

  onModuleDestroy() {
    if (this.first) clearTimeout(this.first)
    if (this.daily) clearInterval(this.daily)
  }

  async runOnce(
    now: Date = new Date()
  ): Promise<{ expired: number; deleted: number }> {
    const expireBefore = new Date(
      now.getTime() - LEAD_EXPIRE_AFTER_DAYS * DAY_MS
    )
    const deleteBefore = new Date(now)
    deleteBefore.setMonth(deleteBefore.getMonth() - LEAD_RETENTION_MONTHS)

    // apaga primeiro: o que já passou de 24 meses não precisa nem expirar
    const deleted = await this.leads.deleteOlderThan(deleteBefore)
    const expired = await this.leads.expireStale(expireBefore, now)
    this.logger.log(
      `Retenção de leads: ${expired} expirados, ${deleted} apagados`
    )
    return { expired, deleted }
  }

  private async safeRun() {
    try {
      await this.runOnce()
    } catch {
      // Nunca derruba o processo nem registra detalhes
      this.logger.warn('Retenção de leads falhou')
    }
  }
}
