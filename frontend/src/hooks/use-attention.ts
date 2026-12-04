'use client'

import { useMemo } from 'react'
import { useGetAllBatches } from '@/api/batches/batches'
import { useGetAllCustomers } from '@/api/customers/customers'
import { useGetAllProductModels } from '@/api/product-models/product-models'
import { useGetAllProducts } from '@/api/products/products'
import { useGetAllSuppliers } from '@/api/suppliers/suppliers'
import { useGetAllUsers } from '@/api/users/users'
import { useGetTotalProductsInStockForMoreThanXDays } from '@/api/admins-kpis-products/admins-kpis-products'
import type { ParamsDto } from '@/api/model'
import {
  type AttentionArea,
  type AttentionContext,
  type AttentionInput,
  computeAttentionCounts,
  deriveNotifications,
  STALE_DAYS
} from '@/components/dashboard/attention'
import { useProductsSummary } from '@/hooks/use-products'
import { useGetPasswordResetRequests } from '@/hooks/use-password-reset-requests'
import { useGetReturns } from '@/hooks/use-returns'
import { useGetSales } from '@/hooks/use-sales'
import { useGetShipments } from '@/hooks/use-shipments'
import { useGetTransfers } from '@/hooks/use-transfers'
import { can } from '@/lib/permissions'
import { queryKeys } from '@/lib/query-keys'
import { unwrapResponse } from '@/lib/unwrap-response'
import { useAuthStore } from '@/stores/use-auth-store'

const STALE_TIME = 5 * 60 * 1000

type Options = {
  /**
   * Também busca os totais que só o acesso rápido mostra (fornecedores,
   * modelos, lotes, clientes). A sidebar e o sino não precisam deles.
   */
  extended?: boolean
}

/**
 * Fonte única das contagens de atenção: sidebar, acesso rápido e central de
 * notificações chamam este hook e o React Query reaproveita as mesmas
 * consultas (mesmas chaves dos hooks das listagens), sem chamadas duplicadas.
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

  const sales = useGetSales()
  const shipments = useGetShipments()
  const returns = useGetReturns()
  const transfers = useGetTransfers()
  const passwordResets = useGetPasswordResetRequests({
    enabled: ctx.canSeePasswordResets
  })
  // A administradora só precisa das contagens (resumo no banco); a revendedora
  // usa a lista, que é só o estoque dela.
  const products = useGetAllProducts({
    query: {
      queryKey: queryKeys.products.all(),
      staleTime: STALE_TIME,
      enabled: !isAdminArea
    }
  })
  const productsSummary = useProductsSummary(isAdminArea)
  const users = useGetAllUsers({
    query: {
      queryKey: queryKeys.users.all(),
      staleTime: 2 * 60 * 1000,
      enabled: canReadUsers
    }
  })
  const staleStock = useGetTotalProductsInStockForMoreThanXDays(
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
  const customers = useGetAllCustomers({
    query: {
      queryKey: queryKeys.customers.all(),
      staleTime: STALE_TIME,
      enabled: extended && !isAdminArea
    }
  })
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
  const batches = useGetAllBatches({
    query: {
      queryKey: queryKeys.batches.all(),
      staleTime: STALE_TIME,
      enabled: extended && isAdminArea
    }
  })

  const { userId, canApproveUsers, canSeePasswordResets, canAct } = ctx
  const salesData = sales.data
  const shipmentsData = shipments.data
  const returnsData = returns.data
  const transfersData = transfers.data
  const resetsData = passwordResets.data
  const productsData = products.data
  const summaryData = productsSummary.data
  const usersData = users.data
  const staleData = staleStock.data
  const customersData = customers.data
  const suppliersData = suppliers.data
  const modelsData = models.data
  const batchesData = batches.data

  const { counts, notifications } = useMemo(() => {
    const input: AttentionInput = {
      sales: salesData,
      shipments: shipmentsData,
      returns: returnsData,
      transfers: transfersData,
      passwordResets: resetsData,
      products: unwrapResponse<AttentionInput['products']>(productsData),
      productCounts: summaryData
        ? {
            inStock: summaryData
              .filter((r) => r.status === 'IN_STOCK')
              .reduce((acc, r) => acc + r.count, 0),
            assigned: summaryData
              .filter((r) => r.status === 'ASSIGNED')
              .reduce((acc, r) => acc + r.count, 0)
          }
        : undefined,
      users: unwrapResponse<AttentionInput['users']>(usersData),
      staleStock: unwrapResponse<number>(staleData),
      customers: unwrapResponse<unknown[]>(customersData),
      suppliers: unwrapResponse<unknown[]>(suppliersData),
      models: unwrapResponse<unknown[]>(modelsData),
      batches: unwrapResponse<unknown[]>(batchesData)
    }
    const context: AttentionContext = {
      area,
      userId,
      canApproveUsers,
      canSeePasswordResets,
      canAct
    }
    return {
      counts: computeAttentionCounts(input, context),
      notifications: deriveNotifications(input, context)
    }
  }, [
    area,
    userId,
    canApproveUsers,
    canSeePasswordResets,
    canAct,
    salesData,
    shipmentsData,
    returnsData,
    transfersData,
    resetsData,
    productsData,
    summaryData,
    usersData,
    staleData,
    customersData,
    suppliersData,
    modelsData,
    batchesData
  ])

  const totals = {
    sales: sales.data?.length,
    shipments: shipments.data?.length,
    returns: returns.data?.length,
    transfers: transfers.data?.length
  }

  // Pronto quando as listas principais chegaram (as opcionais completam depois).
  const isReady =
    !!role &&
    [sales, shipments, returns, transfers].every(
      (q) => q.isSuccess || q.isError
    )
  // Tudo que gera notificação terminou sem erro (consulta desligada conta
  // como terminada). Só então dá para esquecer marcas de itens que sumiram.
  const notificationQueries = [
    sales,
    shipments,
    returns,
    transfers,
    products,
    productsSummary,
    users,
    passwordResets,
    staleStock
  ]
  const isComplete =
    isReady &&
    notificationQueries.every(
      (q) => !q.isError && (q.isSuccess || q.fetchStatus === 'idle')
    )

  return { counts, notifications, totals, ctx, isReady, isComplete }
}
