import { UUID } from 'crypto'
import { Lead } from '@/modules/lead/domain/entities/lead.entity'
import { LeadAssignedBy } from '@/modules/lead/domain/enums/lead-assigned-by.enum'
import { LeadStatus } from '@/modules/lead/domain/enums/lead-status.enum'
import { LeadSort } from '@/modules/lead/domain/services/lead-search'

export interface RouteLeadCommand {
  customerId: UUID
  productModelId: UUID
  /** Coordenadas (grosseiras) da cliente; null = sem CEP, vai para a administração. */
  customerCoords: { lat: number; lng: number } | null
  radiusKm: number
  tieBandKm: number
  /** Janela de idempotência por cliente + modelo. */
  idempotencyWindowMs: number
}

export interface RoutedLead {
  lead: Lead
  /** true = já existia um lead recente da mesma cliente para o mesmo modelo. */
  reused: boolean
  /** Telefone cadastrado da revendedora do lead (null para a administração). */
  resellerPhone: string | null
}

/** Linha da lista da revendedora: a cliente aparece SÓ porque o lead é dela. */
export interface ResellerLeadRow {
  id: string
  code: string
  productName: string
  status: LeadStatus
  createdAt: Date
  customerName: string
  customerPhone: string | null
}

export interface AdminLeadRow {
  id: string
  code: string
  productName: string
  status: LeadStatus
  assignedTo: 'RESELLER' | 'ADMIN'
  assignedBy: LeadAssignedBy
  distanceKm: number | null
  resellerId: string | null
  resellerName: string | null
  createdAt: Date
  contactedAt: Date | null
  waOpenedAt: Date | null
  customerId: string
  customerName: string
  customerEmail: string | null
  customerCpfMask: string | null
}

export interface AdminLeadFilter {
  status?: LeadStatus
  resellerId?: UUID
  start?: Date
  end?: Date
  /** Código do lead, nome da peça ou nome da cliente (ILIKE parametrizado). */
  search?: string
  sort?: LeadSort
  page: number
  limit: number
}

export abstract class LeadRepository {
  /**
   * Idempotência + roteamento + criação numa única transação (ver ADR-3):
   * devolve o lead recente da mesma cliente/modelo, ou escolhe a revendedora,
   * trava a linha dela, grava o lead e move `last_lead_at`.
   */
  abstract routeAndCreate(command: RouteLeadCommand): Promise<RoutedLead>
  /** Id interno do modelo pelo slug (a visibilidade já foi checada no catálogo). */
  abstract findModelIdBySlug(slug: string): Promise<UUID | null>
  abstract findById(id: string): Promise<Lead | null>
  /** Muda o status só se ainda estiver em `from`; null se perdeu a corrida. */
  abstract transition(
    id: string,
    from: LeadStatus,
    to: LeadStatus,
    now: Date
  ): Promise<Lead | null>
  /** Marca `wa_opened_at` uma vez; false se o lead não é da cliente. */
  abstract markWaOpened(
    code: string,
    customerId: UUID,
    now: Date
  ): Promise<boolean>
  abstract pageForReseller(
    resellerId: UUID,
    page: number,
    limit: number,
    status?: LeadStatus
  ): Promise<{ items: ResellerLeadRow[]; total: number }>
  abstract pageForAdmin(
    filter: AdminLeadFilter
  ): Promise<{ items: AdminLeadRow[]; total: number }>
  /** NEW criados antes de `before` viram EXPIRED; devolve quantos. */
  abstract expireStale(before: Date, now: Date): Promise<number>
  /** Apaga leads criados antes de `before`; devolve quantos. */
  abstract deleteOlderThan(before: Date): Promise<number>
}

export const LEAD_REPOSITORY = 'LeadRepository'
