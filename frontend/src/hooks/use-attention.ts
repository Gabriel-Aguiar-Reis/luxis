'use client'

import { useMemo } from 'react'
import { useGetAllProductModels } from '@/api/product-models/product-models'
import { useGetAllSuppliers } from '@/api/suppliers/suppliers'
import { useGetTotalProductsInStockForMoreThanXDays } from '@/api/admins-kpis-products/admins-kpis-products'
import { useResellerProductKpiGetStaleProductsCount } from '@/api/reseller-kpis-products/reseller-kpis-products'
import type {
  GetOwnershipTransfersPageParams,
  GetReturnsPageParams,
  GetSalesPageParams,
  GetShipmentsPageParams,
  GetUsersPageParams,
  ParamsDto
} from '@/api/model'
import {
  type AttentionArea,
  type AttentionContext,
  type AttentionInput,
  type CountedList,
  computeAttentionCounts,
  deriveNotifications,
  STALE_DAYS
} from '@/components/dashboard/attention'
import { useBatchesSummary } from '@/hooks/use-batches'
import { useCustomersPage } from '@/hooks/use-customers'
import { useProductsSummaryByCategory } from '@/hooks/use-products'
import { useGetPasswordResetRequests } from '@/hooks/use-password-reset-requests'
import { useReturnsPage } from '@/hooks/use-returns'
import { useSalesPage } from '@/hooks/use-sales'
import { useShipmentsPage } from '@/hooks/use-shipments'
import { useTransfersPage } from '@/hooks/use-transfers'
import { useUsersPage } from '@/hooks/use-users'
import { can } from '@/lib/permissions'
import { queryKeys } from '@/lib/query-keys'
import { unwrapResponse } from '@/lib/unwrap-response'
import { useAuthStore } from '@/stores/use-auth-store'

const STALE_TIME = 5 * 60 * 1000

/**
 * Quantos itens de cada tipo baixar: os mais antigos. Notificações
 * individuais existem só até `MAX_SINGLE_NOTIFICATIONS` (3) itens; acima disso
 * o grupo usa o total exato do servidor (`statusCounts`).
 */
const ITEMS = 20

type Options = {
  /**
   * Também busca os totais que só o acesso rápido mostra (fornecedores,
   * modelos, lotes, clientes). A sidebar e o sino não precisam deles.
   */
  extended?: boolean
}

type PageData<T> =
  | { items: T[]; statusCounts: Record<string, number> }
  | undefined

function mergeItems<T extends { id: string }>(
  ...pages: PageData<T>[]
): T[] | undefined {
  if (pages.every((page) => !page)) return undefined
  const seen = new Map<string, T>()
  for (const page of pages) {
    for (const item of page?.items ?? []) seen.set(item.id, item)
  }
  return [...seen.values()]
}

/** Contagem por status (igual em todas as chamadas do mesmo recurso). */
const countsOf = (...pages: PageData<unknown>[]) =>
  pages.find((page) => page)?.statusCounts

/** Itens mais antigos em aberto de um status. */
const oldest = <P>(sort: string, status: string, limit = ITEMS) =>
  ({ page: 1, limit, sort, status: [status] }) as P

/**
 * Fonte única das contagens de atenção: sidebar, acesso rápido e central de
 * notificações chamam este hook e o React Query reaproveita as mesmas
 * consultas. Nada de listas inteiras: cada tipo traz os 20 itens mais antigos
 * em aberto e as contagens exatas por status (do servidor).
 */
export function useAttention(area: AttentionArea, options: Options = {}) {
  const user = useAuthStore((state) => state.user)
  const role = user?.role
  const isAdminArea = area === 'admin'
  const extended = !!options.extended

  const ctx: AttentionContext = {
    area,
    userId: user?.id,
    canApproveUsers: isAdminArea && can(role, 'update', 'user'),
    canSeePasswordResets: isAdminArea && can(role, 'read', 'passwordReset'),
    canAct: isAdminArea ? can(role, 'update', 'shipment') : true
  }
  const canReadUsers = isAdminArea && can(role, 'read', 'user')
  const canReadKpi = isAdminArea && can(role, 'read', 'adminKpi')

  const salesOverdue = useSalesPage(
    oldest<GetSalesPageParams>('saleDate:asc', 'INSTALLMENTS_OVERDUE')
  )
  const salesPending = useSalesPage(
    oldest<GetSalesPageParams>('saleDate:asc', 'PENDING')
  )
  const shipmentsPending = useShipmentsPage(
    oldest<GetShipmentsPageParams>('createdAt:asc', 'PENDING'),
    isAdminArea
  )
  const shipmentsApproved = useShipmentsPage(
    oldest<GetShipmentsPageParams>('createdAt:asc', 'APPROVED')
  )
  const returnsPending = useReturnsPage(
    oldest<GetReturnsPageParams>('createdAt:asc', 'PENDING')
  )
  const returnsApproved = useReturnsPage(
    oldest<GetReturnsPageParams>('createdAt:asc', 'APPROVED')
  )
  // Pendentes por pessoa são poucas; 50 cobre a separação "chegando para mim".
  const transfersPending = useTransfersPage(
    oldest<GetOwnershipTransfersPageParams>('transferDate:asc', 'PENDING', 50)
  )
  const usersPending = useUsersPage(
    { page: 1, limit: ITEMS, status: ['PENDING'] } as GetUsersPageParams,
    canReadUsers
  )
  const usersActive = useUsersPage(
    {
      page: 1,
      limit: 1,
      status: ['ACTIVE'],
      role: ['RESELLER']
    } as GetUsersPageParams,
    canReadUsers
  )
  const passwordResets = useGetPasswordResetRequests({
    enabled: ctx.canSeePasswordResets
  })
  // Peças em estoque / com a revendedora: resumo agregado no banco (a
  // revendedora recebe só o próprio estoque).
  const productsSummary = useProductsSummaryByCategory()
  const staleAdmin = useGetTotalProductsInStockForMoreThanXDays(
    STALE_DAYS,
    {} as ParamsDto,
    undefined,
    {
      query: {
        queryKey:
          queryKeys.kpis.admin.totalProductsInStockForMoreThan(STALE_DAYS),
        staleTime: STALE_TIME,
        enabled: canReadKpi
      }
    }
  )
  // Revendedora: peças paradas contadas no banco (chegada por romaneio ou
  // transferência há mais de STALE_DAYS dias).
  const staleReseller = useResellerProductKpiGetStaleProductsCount(
    { days: STALE_DAYS },
    {
      query: {
        // Sob a chave de produtos: venda, romaneio e transferência a recarregam.
        queryKey: [...queryKeys.products.all(), 'stale', STALE_DAYS],
        staleTime: STALE_TIME,
        enabled: !isAdminArea && !!role
      }
    }
  )
  const customers = useCustomersPage(
    { page: 1, limit: 1 },
    extended && !isAdminArea
  )
  const suppliers = useGetAllSuppliers({
    query: {
      queryKey: queryKeys.suppliers.all(),
      staleTime: STALE_TIME,
      enabled: extended && isAdminArea
    }
  })
  const models = useGetAllProductModels({
    query: {
      queryKey: queryKeys.productModels.all(),
      staleTime: STALE_TIME,
      enabled: extended && isAdminArea
    }
  })
  const batches = useBatchesSummary(extended && isAdminArea)

  const { userId, canApproveUsers, canSeePasswordResets, canAct } = ctx
  const salesOverdueData = salesOverdue.data
  const salesPendingData = salesPending.data
  const shipmentsPendingData = shipmentsPending.data
  const shipmentsApprovedData = shipmentsApproved.data
  const returnsPendingData = returnsPending.data
  const returnsApprovedData = returnsApproved.data
  const transfersPendingData = transfersPending.data
  const usersPendingData = usersPending.data
  const usersActiveData = usersActive.data
  const resetsData = passwordResets.data
  const summaryData = productsSummary.data
  const staleAdminData = staleAdmin.data
  const staleResellerData = staleReseller.data
  const customersData = customers.data
  const suppliersData = suppliers.data
  const modelsData = models.data
  const batchesData = batches.data

  const { counts, notifications, totals } = useMemo(() => {
    const statusCounts: Partial<Record<CountedList, Record<string, number>>> =
      {}
    const set = (key: CountedList, value?: Record<string, number>) => {
      if (value) statusCounts[key] = value
    }
    set('sales', countsOf(salesOverdueData, salesPendingData))
    set('shipments', countsOf(shipmentsApprovedData, shipmentsPendingData))
    set('returns', countsOf(returnsPendingData, returnsApprovedData))
    set('transfers', countsOf(transfersPendingData))
    set('users', countsOf(usersPendingData))

    const pieces = (status: string) =>
      summaryData
        ?.filter((row) => row.status === status)
        .reduce((acc, row) => acc + row.count, 0) ?? 0

    const input: AttentionInput = {
      sales: mergeItems(salesOverdueData, salesPendingData),
      shipments: mergeItems(shipmentsPendingData, shipmentsApprovedData),
      returns: mergeItems(returnsPendingData, returnsApprovedData),
      transfers: mergeItems(transfersPendingData),
      passwordResets: resetsData,
      users: usersPendingData?.items,
      statusCounts,
      usersActive: usersActiveData?.total,
      productCounts: summaryData
        ? { inStock: pieces('IN_STOCK'), assigned: pieces('ASSIGNED') }
        : undefined,
      piecesWithMe:
        !isAdminArea && summaryData ? pieces('ASSIGNED') : undefined,
      staleStock: unwrapResponse<number>(
        isAdminArea ? staleAdminData : staleResellerData
      ),
      sizes: {
        customers: customersData?.total,
        suppliers: unwrapResponse<unknown[]>(suppliersData)?.length,
        models: unwrapResponse<unknown[]>(modelsData)?.length,
        batches: batchesData?.length
      }
    }
    const context: AttentionContext = {
      area,
      userId,
      canApproveUsers,
      canSeePasswordResets,
      canAct
    }
    const totalOf = (key: CountedList) => {
      const record = statusCounts[key]
      return record
        ? Object.values(record).reduce((acc, value) => acc + value, 0)
        : undefined
    }
    return {
      counts: computeAttentionCounts(input, context),
      notifications: deriveNotifications(input, context),
      totals: {
        sales: totalOf('sales'),
        shipments: totalOf('shipments'),
        returns: totalOf('returns'),
        transfers: totalOf('transfers')
      }
    }
  }, [
    area,
    isAdminArea,
    userId,
    canApproveUsers,
    canSeePasswordResets,
    canAct,
    salesOverdueData,
    salesPendingData,
    shipmentsPendingData,
    shipmentsApprovedData,
    returnsPendingData,
    returnsApprovedData,
    transfersPendingData,
    usersPendingData,
    usersActiveData,
    resetsData,
    summaryData,
    staleAdminData,
    staleResellerData,
    customersData,
    suppliersData,
    modelsData,
    batchesData
  ])

  const main = [
    salesOverdue,
    salesPending,
    shipmentsApproved,
    returnsPending,
    returnsApproved,
    transfersPending
  ]
  // Pronto quando as listas principais chegaram (as opcionais completam depois).
  const isReady = !!role && main.every((q) => q.isSuccess || q.isError)
  // Tudo que gera notificação terminou sem erro (consulta desligada conta
  // como terminada). Só então dá para esquecer marcas de itens que sumiram.
  const notificationQueries = [
    ...main,
    shipmentsPending,
    usersPending,
    passwordResets,
    productsSummary,
    staleAdmin,
    staleReseller
  ]
  const isComplete =
    isReady &&
    notificationQueries.every(
      (q) => !q.isError && (q.isSuccess || q.fetchStatus === 'idle')
    )

  return { counts, notifications, totals, ctx, isReady, isComplete }
}
