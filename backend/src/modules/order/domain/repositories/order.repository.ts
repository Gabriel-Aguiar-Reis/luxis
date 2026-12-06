import { UUID } from 'crypto'
import { Order } from '@/modules/order/domain/entities/order.entity'
import { OrderAssignedBy } from '@/modules/order/domain/enums/order-assigned-by.enum'
import { OrderStatus } from '@/modules/order/domain/enums/order-status.enum'
import { OrderSort } from '@/modules/order/domain/services/order-search'

export interface RouteOrderCommand {
  customerId: UUID
  /** Itens já cotados pelo servidor (modelos distintos, preço do servidor). */
  lines: { productModelId: UUID; quantity: number; unitPrice: string }[]
  /** Coordenadas (grosseiras) da cliente; null = sem CEP, vai para a administração. */
  customerCoords: { lat: number; lng: number } | null
  radiusKm: number
  tieBandKm: number
  /** Janela de idempotência e de substituição por cliente + carrinho. */
  idempotencyWindowMs: number
}

export interface RoutedOrder {
  order: Order
  /** true = já existia um pedido recente da mesma cliente com o mesmo carrinho. */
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
   * devolve o pedido recente da mesma cliente/carrinho, ou escolhe a revendedora
   * por cobertura do carrinho, trava a linha dela, grava o pedido com os itens,
   * move `last_order_at` e expira os NEW sem wa_opened_at de outro carrinho da
   * mesma cliente na janela.
   */
  abstract routeAndCreate(command: RouteOrderCommand): Promise<RoutedOrder>
  /** Modelos pelos slugs (slug sem modelo simplesmente não volta). */
  abstract findModelsBySlugs(
    slugs: string[]
  ): Promise<{ slug: string; modelId: UUID; name: string }[]>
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
