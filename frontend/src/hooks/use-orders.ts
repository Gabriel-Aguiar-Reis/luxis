import { keepPreviousData, type QueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { toast } from 'sonner'
import {
  useGetOrderKpiSummary as useGetOrderKpiSummaryRaw,
  useGetOrdersByReseller as useGetOrdersByResellerRaw
} from '@/api/admins-kpis-orders/admins-kpis-orders'
import {
  useGetOrdersPage as useGetOrdersPageRaw,
  useGetMyOrders as useGetMyOrdersRaw,
  useUpdateOrderStatus as useUpdateOrderStatusRaw
} from '@/api/orders/orders'
import type {
  AdminOrderPageDto,
  GetOrderKpiSummaryParams,
  GetOrdersByResellerParams,
  GetOrdersPageParams,
  GetMyOrdersParams,
  OrderKpiSummaryDto,
  OrdersByResellerDto,
  ResellerOrderPageDto
} from '@/api/model'
import {
  customerEntersPortfolio,
  type OrderAction,
  patchOrderStatusInCache
} from '@/lib/orders'
import { queryKeys } from '@/lib/query-keys'
import { unwrapResponse } from '@/lib/unwrap-response'

/** Orders da revendedora logada (paginado, mais novos primeiro). */
export function useMyOrders(params: GetMyOrdersParams, enabled = true) {
  const result = useGetMyOrdersRaw(params, {
    query: {
      enabled,
      queryKey: queryKeys.orders.my(params),
      placeholderData: keepPreviousData,
      staleTime: 30 * 1000
    }
  })
  return { ...result, data: unwrapResponse<ResellerOrderPageDto>(result.data) }
}

/** Uma página de orders para a administração (filtros no banco). */
export function useOrdersPage(params: GetOrdersPageParams, enabled = true) {
  const result = useGetOrdersPageRaw(params, {
    query: {
      enabled,
      queryKey: queryKeys.orders.page(params),
      placeholderData: keepPreviousData,
      staleTime: 30 * 1000
    }
  })
  return { ...result, data: unwrapResponse<AdminOrderPageDto>(result.data) }
}

export function useOrderKpiSummary(params: GetOrderKpiSummaryParams) {
  const result = useGetOrderKpiSummaryRaw(params, {
    query: {
      queryKey: queryKeys.orders.kpiSummary(params),
      staleTime: 60 * 1000
    }
  })
  return { ...result, data: unwrapResponse<OrderKpiSummaryDto>(result.data) }
}

export function useOrdersByReseller(params: GetOrdersByResellerParams) {
  const result = useGetOrdersByResellerRaw(params, {
    query: {
      queryKey: queryKeys.orders.kpiByReseller(params),
      staleTime: 60 * 1000
    }
  })
  return {
    ...result,
    data: unwrapResponse<OrdersByResellerDto[]>(result.data)
  }
}

type Snapshot = [readonly unknown[], unknown][]

/**
 * Muda o status do order com atualização otimista: a lista já mostra o novo
 * status; se o servidor recusar, volta ao que estava (rollback). Ao contatar
 * ou vender, avisa que a cliente entrou na carteira.
 */
export function useUpdateOrderStatus(queryClient: QueryClient) {
  const t = useTranslations('Orders.toast')
  const ordersKey = queryKeys.orders.all()

  const mutation = useUpdateOrderStatusRaw<
    Error & { status?: number },
    { snapshot: Snapshot }
  >({
    mutation: {
      onMutate: async ({ id, data }) => {
        await queryClient.cancelQueries({ queryKey: ordersKey })
        const snapshot = queryClient.getQueriesData({
          queryKey: ordersKey
        }) as Snapshot
        queryClient.setQueriesData({ queryKey: ordersKey }, (old) =>
          patchOrderStatusInCache(old, id, data.status)
        )
        return { snapshot }
      },
      onError: (error, _vars, context) => {
        for (const [key, value] of context?.snapshot ?? []) {
          queryClient.setQueryData(key, value)
        }
        toast.error(error.status === 409 ? t('conflict') : t('error'))
      },
      onSuccess: (_response, { data }) => {
        // A carteira ganhou a cliente: as listas de clientes precisam recarregar.
        if (customerEntersPortfolio(data.status)) {
          void queryClient.invalidateQueries({
            queryKey: queryKeys.customers.all()
          })
        }
      },
      onSettled: () => queryClient.invalidateQueries({ queryKey: ordersKey })
    }
  })

  return {
    ...mutation,
    /**
     * `portfolio` diz se o aviso "cliente entrou na carteira" cabe (por padrão
     * sim ao contatar/vender; a administração passa `false` para order sem
     * revendedora).
     */
    mutate: (
      id: string,
      status: OrderAction,
      options?: { portfolio?: boolean }
    ) =>
      mutation.mutate(
        { id, data: { status } },
        {
          onSuccess: () => {
            const portfolio =
              options?.portfolio ?? customerEntersPortfolio(status)
            toast.success(
              portfolio && customerEntersPortfolio(status)
                ? t('portfolio')
                : t('updated')
            )
          }
        }
      )
  }
}
