import { LeadAssignedBy } from '@/modules/lead/domain/enums/lead-assigned-by.enum'

/** Revendedora que passou nos filtros do SQL (raio, estoque da peça, opt-in...). */
export interface RouteCandidate {
  id: string
  distanceKm: number
  lastLeadAt: Date | null
  phone: string
}

export interface RouteChoice {
  candidate: RouteCandidate
  assignedBy: LeadAssignedBy.NEAREST | LeadAssignedBy.ROUND_ROBIN
}

const lastLeadKey = (c: RouteCandidate) =>
  c.lastLeadAt ? c.lastLeadAt.getTime() : Number.NEGATIVE_INFINITY

const compareId = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0)

/**
 * Escolha (ADR-3): a mais próxima; quem estiver a até `tieBandKm` da melhor
 * entra em empate, que se resolve por menor `last_lead_at` (nulo primeiro) e,
 * por fim, menor `id`. Sem candidata: null (cai na administração).
 */
export function pickReseller(
  candidates: RouteCandidate[],
  tieBandKm: number
): RouteChoice | null {
  if (candidates.length === 0) return null
  const best = Math.min(...candidates.map((c) => c.distanceKm))
  // epsilon: distâncias vêm de ponto flutuante e a borda da faixa conta
  const tied = candidates
    .filter((c) => c.distanceKm - best <= tieBandKm + 1e-9)
    .sort((a, b) => {
      const byLast = lastLeadKey(a) - lastLeadKey(b)
      // -Infinity - -Infinity é NaN: dois nulos empatam e seguem para o id
      if (byLast !== 0 && !Number.isNaN(byLast)) return byLast
      return compareId(a.id, b.id)
    })
  return {
    candidate: tied[0],
    assignedBy:
      tied.length > 1 ? LeadAssignedBy.ROUND_ROBIN : LeadAssignedBy.NEAREST
  }
}
