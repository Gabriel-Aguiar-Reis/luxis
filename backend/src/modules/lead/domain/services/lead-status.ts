import { LeadStatus } from '@/modules/lead/domain/enums/lead-status.enum'

/**
 * Transições manuais válidas: NEW → CONTACTED → SOLD | LOST. SOLD, LOST e
 * EXPIRED são finais (EXPIRED só nasce na rotina diária).
 */
const TRANSITIONS: Record<LeadStatus, LeadStatus[]> = {
  [LeadStatus.NEW]: [LeadStatus.CONTACTED],
  [LeadStatus.CONTACTED]: [LeadStatus.SOLD, LeadStatus.LOST],
  [LeadStatus.SOLD]: [],
  [LeadStatus.LOST]: [],
  [LeadStatus.EXPIRED]: []
}

export function canTransition(from: LeadStatus, to: LeadStatus): boolean {
  return TRANSITIONS[from]?.includes(to) ?? false
}

/** Lead "atendido" (ADR-5): a cliente entra na carteira da revendedora. */
export function isHandledStatus(status: LeadStatus): boolean {
  return status === LeadStatus.CONTACTED || status === LeadStatus.SOLD
}
