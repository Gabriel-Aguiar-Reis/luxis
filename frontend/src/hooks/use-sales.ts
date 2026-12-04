import {
  useGetAllSales as useGetAllSalesRaw,
  useGetSalesPage as useGetSalesPageRaw,
  useGetAvailableProductsToSell as useGetAvailableProductsToSellRaw,
  useGetOneSale as useGetOneSaleRaw,
  useCreateSale as useCreateSaleRaw,
  useDeleteSale as useDeleteSaleRaw,
  useUpdateSale as useUpdateSaleRaw,
  useMarkInstallmentPaid as useMarkInstallmentPaidRaw,
  useUpdateSaleStatus as useUpdateSaleStatusRaw,
  useConfirmSale as useConfirmSaleRaw,
  useGetSalesSummary as useGetSalesSummaryRaw,
  useGetCustomerPurchaseFacts as useGetCustomerPurchaseFactsRaw
} from '@/api/sales/sales'
import type {
  GetSalesPageParams,
  GetSaleDto,
  SalePageResponseDto,
  GetAvailableProductsToSellDto,
  CreateSaleDto as OrvalCreateSaleDto,
  UpdateSaleDto as OrvalUpdateSaleDto,
  UpdateSaleStatusDto as OrvalUpdateSaleStatusDto,
  MarkInstallmentPaidDto as OrvalMarkInstallmentPaidDto
} from '@/api/model'
import type {
  CustomerFactsData,
  SalesSummaryData
} from '@/lib/kpi/summary-metrics'
import { keepPreviousData, QueryClient } from '@tanstack/react-query'
import { queryKeys } from '@/lib/query-keys'
import { unwrapResponse } from '@/lib/unwrap-response'
import { useTranslations } from 'next-intl'
import { toast } from 'sonner'

export type GetAllSalesResponse = GetSaleDto[]
export type GetOneSaleResponse = GetSaleDto
export type CreateSaleDto = OrvalCreateSaleDto
export type UpdateSaleDto = OrvalUpdateSaleDto
export type UpdateSaleStatusDto = OrvalUpdateSaleStatusDto
export type MarkInstallmentPaidDto = OrvalMarkInstallmentPaidDto

export enum PaymentMethod {
  DEBIT = 'DEBIT',
  CREDIT = 'CREDIT',
  CASH = 'CASH',
  PIX = 'PIX',
  EXCHANGE = 'EXCHANGE'
}

/** Uma página de vendas (busca, filtros e ordenação no banco). */
export function useSalesPage(params: GetSalesPageParams, enabled = true) {
  const result = useGetSalesPageRaw(params, {
    query: {
      enabled,
      // Sob `sales`: toda invalidação de vendas recarrega as páginas.
      queryKey: [...queryKeys.sales.all(), 'page', params],
      placeholderData: keepPreviousData,
      staleTime: 30 * 1000
    }
  })
  return {
    ...result,
    data: unwrapResponse<SalePageResponseDto>(result.data)
  }
}

export function useGetAvailableProductsToSell(enabled = true) {
  const result = useGetAvailableProductsToSellRaw({
    query: {
      queryKey: queryKeys.sales.availableProducts(),
      enabled,
      staleTime: 5 * 60 * 1000
    }
  })
  return {
    ...result,
    data: unwrapResponse<GetAvailableProductsToSellDto>(result.data)
  }
}

export function useConfirmSale(queryClient: QueryClient) {
  const t = useTranslations('HookFeedback.sales')

  const mutation = useConfirmSaleRaw({
    mutation: {
      onSuccess: async (_response, variables) => {
        toast.success(t('confirmSuccess'))
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: queryKeys.sales.all() }),
          // confirmar/cancelar/excluir venda mexe no estoque da revendedora
          queryClient.invalidateQueries({
            queryKey: queryKeys.inventory.all()
          }),
          queryClient.invalidateQueries({ queryKey: queryKeys.products.all() }),
          queryClient.invalidateQueries({
            queryKey: queryKeys.sales.detail(variables.id)
          })
        ])
      },
      onError: (e: Error) => {
        toast.error(
          t('confirmError', { message: e.message || t('unexpectedError') })
        )
      }
    }
  })

  return {
    ...mutation,
    mutate: (id: string) => mutation.mutate({ id }),
    mutateAsync: (id: string) => mutation.mutateAsync({ id })
  }
}

export function useGetSales() {
  const result = useGetAllSalesRaw({
    query: { queryKey: queryKeys.sales.all(), staleTime: 5 * 60 * 1000 }
  })
  return {
    ...result,
    data: unwrapResponse<GetSaleDto[]>(result.data)
  }
}

export function useGetSale(id: string) {
  const result = useGetOneSaleRaw(id, {
    query: {
      queryKey: queryKeys.sales.detail(id),
      enabled: !!id,
      staleTime: 0,
      refetchOnWindowFocus: true
    }
  })
  return {
    ...result,
    data: unwrapResponse<GetSaleDto>(result.data)
  }
}

export function useCreateSale(queryClient: QueryClient) {
  const t = useTranslations('HookFeedback.sales')

  const mutation = useCreateSaleRaw({
    mutation: {
      onSuccess: async () => {
        toast.success(t('createSuccess'))
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: queryKeys.sales.all() }),
          // confirmar/cancelar/excluir venda mexe no estoque da revendedora
          queryClient.invalidateQueries({
            queryKey: queryKeys.inventory.all()
          }),
          queryClient.invalidateQueries({ queryKey: queryKeys.products.all() }),
          queryClient.invalidateQueries({
            queryKey: queryKeys.sales.availableProducts()
          })
        ])
      },
      onError: (e: Error) => {
        toast.error(
          t('createError', { message: e.message || t('unexpectedError') })
        )
      }
    }
  })

  return {
    ...mutation,
    mutate: (
      data: CreateSaleDto,
      options?: { onSuccess?: (data: any) => void }
    ) =>
      mutation.mutate({ data }, {
        onSuccess: options?.onSuccess
          ? (response: any) => options.onSuccess?.((response as any)?.data)
          : undefined
      } as any),
    mutateAsync: (data: CreateSaleDto) => mutation.mutateAsync({ data })
  }
}

export function useDeleteSale(queryClient: QueryClient) {
  const t = useTranslations('HookFeedback.sales')

  const mutation = useDeleteSaleRaw({
    mutation: {
      onSuccess: async (_response, variables) => {
        toast.success(t('deleteSuccess'))
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: queryKeys.sales.all() }),
          // confirmar/cancelar/excluir venda mexe no estoque da revendedora
          queryClient.invalidateQueries({
            queryKey: queryKeys.inventory.all()
          }),
          queryClient.invalidateQueries({ queryKey: queryKeys.products.all() }),
          queryClient.invalidateQueries({
            queryKey: queryKeys.sales.availableProducts()
          })
        ])
        queryClient.removeQueries({
          queryKey: queryKeys.sales.detail(variables.id)
        })
      },
      onError: (e: Error) => {
        toast.error(
          t('deleteError', { message: e.message || t('unexpectedError') })
        )
      }
    }
  })

  return {
    ...mutation,
    mutate: (id: string) => mutation.mutate({ id }),
    mutateAsync: (id: string) => mutation.mutateAsync({ id })
  }
}

export function useUpdateSale(queryClient: QueryClient) {
  const t = useTranslations('HookFeedback.sales')

  const mutation = useUpdateSaleRaw({
    mutation: {
      onSuccess: async (_response, variables) => {
        toast.success(t('updateSuccess'))
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: queryKeys.sales.all() }),
          // confirmar/cancelar/excluir venda mexe no estoque da revendedora
          queryClient.invalidateQueries({
            queryKey: queryKeys.inventory.all()
          }),
          queryClient.invalidateQueries({ queryKey: queryKeys.products.all() }),
          queryClient.invalidateQueries({
            queryKey: queryKeys.sales.detail(variables.id)
          }),
          queryClient.invalidateQueries({
            queryKey: queryKeys.sales.availableProducts()
          })
        ])
      },
      onError: (e: Error) => {
        toast.error(
          t('updateError', { message: e.message || t('unexpectedError') })
        )
      }
    }
  })

  return {
    ...mutation,
    mutate: ({ id, dto }: { id: string; dto: UpdateSaleDto }) =>
      mutation.mutate({ id, data: dto }),
    mutateAsync: ({ id, dto }: { id: string; dto: UpdateSaleDto }) =>
      mutation.mutateAsync({ id, data: dto })
  }
}

export function useUpdateMarkInstallmentPaid(queryClient: QueryClient) {
  const t = useTranslations('HookFeedback.sales')

  const mutation = useMarkInstallmentPaidRaw({
    mutation: {
      onSuccess: async (_response, variables) => {
        toast.success(t('markInstallmentPaidSuccess'))
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: queryKeys.sales.all() }),
          // confirmar/cancelar/excluir venda mexe no estoque da revendedora
          queryClient.invalidateQueries({
            queryKey: queryKeys.inventory.all()
          }),
          queryClient.invalidateQueries({ queryKey: queryKeys.products.all() }),
          queryClient.invalidateQueries({
            queryKey: queryKeys.sales.detail(variables.id)
          })
        ])
      },
      onError: (e: Error) => {
        toast.error(
          t('markInstallmentPaidError', {
            message: e.message || t('unexpectedError')
          })
        )
      }
    }
  })

  return {
    ...mutation,
    mutate: ({ id, dto }: { id: string; dto: MarkInstallmentPaidDto }) =>
      mutation.mutate({ id, data: dto }),
    mutateAsync: ({ id, dto }: { id: string; dto: MarkInstallmentPaidDto }) =>
      mutation.mutateAsync({ id, data: dto })
  }
}

export function useUpdateSaleStatus(queryClient: QueryClient) {
  const t = useTranslations('HookFeedback.sales')

  const mutation = useUpdateSaleStatusRaw({
    mutation: {
      onSuccess: async (_response, variables) => {
        toast.success(t('updateStatusSuccess'))
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: queryKeys.sales.all() }),
          // confirmar/cancelar/excluir venda mexe no estoque da revendedora
          queryClient.invalidateQueries({
            queryKey: queryKeys.inventory.all()
          }),
          queryClient.invalidateQueries({ queryKey: queryKeys.products.all() }),
          queryClient.invalidateQueries({
            queryKey: queryKeys.sales.detail(variables.id)
          })
        ])
      },
      onError: (e: Error) => {
        toast.error(
          t('updateStatusError', { message: e.message || t('unexpectedError') })
        )
      }
    }
  })

  return {
    ...mutation,
    mutate: ({ id, dto }: { id: string; dto: UpdateSaleStatusDto }) =>
      mutation.mutate({ id, data: dto }),
    mutateAsync: ({ id, dto }: { id: string; dto: UpdateSaleStatusDto }) =>
      mutation.mutateAsync({ id, data: dto })
  }
}

/**
 * Vendas agregadas no banco (por dia e por status) para os KPIs, sem baixar
 * venda por venda. Sob a chave de vendas: toda invalidação a recarrega.
 */
export function useSalesSummary(enabled = true) {
  const result = useGetSalesSummaryRaw({
    query: {
      enabled,
      queryKey: [...queryKeys.sales.all(), 'summary'],
      staleTime: 60 * 1000
    }
  })
  return { ...result, data: unwrapResponse<SalesSummaryData>(result.data) }
}

/** Compras por cliente e compradoras por dia, agregadas no banco. */
export function useCustomerPurchaseFacts(enabled = true) {
  const result = useGetCustomerPurchaseFactsRaw({
    query: {
      enabled,
      queryKey: [...queryKeys.sales.all(), 'customer-facts'],
      staleTime: 60 * 1000
    }
  })
  return { ...result, data: unwrapResponse<CustomerFactsData>(result.data) }
}
