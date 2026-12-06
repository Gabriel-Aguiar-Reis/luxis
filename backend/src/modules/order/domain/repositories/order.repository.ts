import { UUID } from 'crypto'
import { Order } from '@/modules/order/domain/entities/order.entity'
import { OrderAssignedBy } from '@/modules/order/domain/enums/order-assigned-by.enum'
import { OrderStatus } from '@/modules/order/domain/enums/order-status.enum'
import { OrderSort } from '@/modules/order/domain/services/order-search'

export interface RouteOrderCommand {
  customerId: UUID
  productModelId: UUID
  /** Coordenadas (grosseiras) da cliente; null = sem CEP, vai para a administração. */
  customerCoords: { lat: number; lng: number } | null
  radiusKm: number
  tieBandKm: number
  /** Janela de idempotência por cliente + modelo. */
  idempotencyWindowMs: number
}

export interface RoutedOrder {
  order: Order
  /** true = já existia um pedido recente da mesma cliente para o mesmo modelo. */
  reused: boolean
  /** Telefone cadastrado da revendedora do pedido (null para a administração). */
  resellerPhone: string | null
}

/** Linha da lista da revendedora: a cliente aparece SÓ porque o pedido é dela. */
export interface ResellerOrderRow {
  id: string
  code: string
  productName: string
  status: OrderStatus
  createdAt: Date
  customerName: string
  customerPhone: string | null
}

export interface AdminOrderRow {
  id: string
  code: string
  productName: string
  status: OrderStatus
  assignedTo: 'RESELLER' | 'ADMIN'
  assignedBy: OrderAssignedBy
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

export interface AdminOrderFilter {
  status?: OrderStatus
  resellerId?: UUID
  start?: Date
  end?: Date
  /** Código do pedido, nome da peça ou nome da cliente (ILIKE parametrizado). */
  search?: string
  sort?: OrderSort
  page: number
  limit: number
}

export abstract class OrderRepository {
  /**
   * Idempotência + roteamento + criação numa única transação (ver ADR-3):
   * devolve o pedido recente da mesma cliente/modelo, ou escolhe a revendedora,
   * trava a linha dela, grava o pedido e move `last_order_at`.
   */
  abstract routeAndCreate(command: RouteOrderCommand): Promise<RoutedOrder>
  /** Id interno do modelo pelo slug (a visibilidade já foi checada no catálogo). */
  abstract findModelIdBySlug(slug: string): Promise<UUID | null>
  abstract findById(id: string): Promise<Order | null>
  /** Muda o status só se ainda estiver em `from`; null se perdeu a corrida. */
  abstract transition(
    id: string,
    from: OrderStatus,
    to: OrderStatus,
    now: Date
  ): Promise<Order | null>
  /** Marca `wa_opened_at` uma vez; false se o pedido não é da cliente. */
  abstract markWaOpened(
    code: string,
    customerId: UUID,
    now: Date
  ): Promise<boolean>
  abstract pageForReseller(
    resellerId: UUID,
    page: number,
    limit: number,
    status?: OrderStatus
  ): Promise<{ items: ResellerOrderRow[]; total: number }>
  abstract pageForAdmin(
    filter: AdminOrderFilter
  ): Promise<{ items: AdminOrderRow[]; total: number }>
  /** NEW criados antes de `before` viram EXPIRED; devolve quantos. */
  abstract expireStale(before: Date, now: Date): Promise<number>
  /** Apaga pedidos criados antes de `before`; devolve quantos. */
  abstract deleteOlderThan(before: Date): Promise<number>
}

export const ORDER_REPOSITORY = 'OrderRepository'
