/** Regras de leads no front (espelham `lead-status.ts` do backend). */
import type { GetLeadsPageParams } from '@/api/model'

export type LeadStatus = 'NEW' | 'CONTACTED' | 'SOLD' | 'LOST' | 'EXPIRED'
export type LeadAction = 'CONTACTED' | 'SOLD' | 'LOST'

export const LEAD_STATUSES: readonly LeadStatus[] = [
  'NEW',
  'CONTACTED',
  'SOLD',
  'LOST',
  'EXPIRED'
]

/** Transições manuais: NEW → CONTACTED → SOLD | LOST. O resto é final. */
const NEXT: Record<LeadStatus, LeadAction[]> = {
  NEW: ['CONTACTED'],
  CONTACTED: ['SOLD', 'LOST'],
  SOLD: [],
  LOST: [],
  EXPIRED: []
}

export function validNextStatuses(status: LeadStatus): LeadAction[] {
  return NEXT[status]
}

/** O backend põe a cliente na carteira da revendedora ao contatar ou vender. */
export function customerEntersPortfolio(status: LeadStatus): boolean {
  return status === 'CONTACTED' || status === 'SOLD'
}

/** Cores dos chips de status (mesmos tokens de badge das outras telas). */
export const leadStatusClass: Record<LeadStatus, string> = {
  NEW: 'bg-badge-1 text-badge-text-1',
  CONTACTED: 'bg-badge-5 text-badge-text-5',
  SOLD: 'bg-badge-4 text-badge-text-4',
  LOST: 'bg-badge-6 text-badge-text-6',
  EXPIRED: 'bg-badge-3 text-badge-text-3'
}

type PageEnvelope = {
  data?: { items?: { id: string; status: string }[] }
}

/**
 * Troca o status de um lead dentro de uma resposta em cache (envelope
 * `{ data: { items } }`), para a atualização otimista. Formato desconhecido
 * volta intacto.
 */
export function patchLeadStatusInCache(
  old: unknown,
  id: string,
  status: LeadStatus
): unknown {
  const envelope = old as PageEnvelope | undefined
  const items = envelope?.data?.items
  if (!envelope || !items) return old
  return {
    ...envelope,
    data: {
      ...envelope.data,
      items: items.map((item) => (item.id === id ? { ...item, status } : item))
    }
  }
}

type Range = { from?: string; to?: string } | undefined

/**
 * Estado da tabela do admin → parâmetros de `GET /leads/page`. O endpoint só
 * filtra por um status, uma revendedora, o período e a busca por texto, e só
 * ordena por data (padrão) ou por status (`NEW` antes dos demais; não há
 * sentido crescente/decrescente, então qualquer seta da coluna Status pede `sort=status`).
 */
export function toLeadsPageParams(query: {
  pageIndex: number
  pageSize: number
  columnFilters: { id: string; value: unknown }[]
  globalFilter?: string
  sorting?: { id: string; desc: boolean }[]
}): GetLeadsPageParams {
  const params: GetLeadsPageParams = {
    page: query.pageIndex + 1,
    limit: query.pageSize
  }
  // Busca no banco: código, peça ou cliente (o backend limita a 80 caracteres).
  const search = query.globalFilter?.trim()
  if (search) params.search = search.slice(0, 80)
  if (query.sorting?.some((entry) => entry.id === 'status')) {
    params.sort = 'status'
  }
  const first = (id: string) => {
    const value = query.columnFilters.find((entry) => entry.id === id)?.value
    return Array.isArray(value) ? value.map(String).find(Boolean) : undefined
  }
  const status = first('status')
  if (status && (LEAD_STATUSES as readonly string[]).includes(status)) {
    params.status = status as LeadStatus
  }
  const resellerId = first('resellerName')
  if (resellerId) params.resellerId = resellerId
  const date = query.columnFilters.find((entry) => entry.id === 'createdAt')
    ?.value as Range
  if (date?.from) params.start = date.from
  if (date?.to) params.end = date.to
  return params
}

/** Duração curta ("12 min", "1 h 30 min", "2 d") para o tempo até o contato. */
export function formatDuration(seconds: number | null | undefined): string {
  if (seconds === null || seconds === undefined || !Number.isFinite(seconds)) {
    return '—'
  }
  const minutes = Math.round(seconds / 60)
  if (minutes < 1) return '< 1 min'
  if (minutes < 60) return `${minutes} min`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) {
    const rest = minutes % 60
    return rest ? `${hours} h ${rest} min` : `${hours} h`
  }
  const days = Math.floor(hours / 24)
  const restHours = hours % 24
  return restHours ? `${days} d ${restHours} h` : `${days} d`
}

/** "12,4 km" (uma casa, na língua da tela) ou "—" sem distância. */
export function formatDistanceKm(
  km: number | null | undefined,
  locale: string
): string {
  if (km === null || km === undefined || !Number.isFinite(km)) return '—'
  const n = new Intl.NumberFormat(locale, {
    maximumFractionDigits: 1
  }).format(km)
  return `${n} km`
}
