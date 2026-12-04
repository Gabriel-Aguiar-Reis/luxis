import {
  useGetAllShipments as useGetAllShipmentsRaw,
  useGetShipmentsPage as useGetShipmentsPageRaw,
  useGetLogisticsSummary as useGetLogisticsSummaryRaw,
  useUpdateShipment as useUpdateShipmentRaw,
  useDeleteShipment as useDeleteShipmentRaw,
  useCreateShipment as useCreateShipmentRaw,
  useUpdateShipmentStatus as useUpdateShipmentStatusRaw
} from '@/api/shipments/shipments'
import type {
  GetShipmentsPageParams,
  ShipmentPageResponseDto,
  GetShipmentDto,
  UpdateShipmentDto as OrvalUpdateShipmentDto,
  UpdateStatusShipmentDto as OrvalUpdateShipmentStatusDto,
  CreateShipmentDto as OrvalCreateShipmentDto
} from '@/api/model'
import type {
  ReturnsSummaryData,
  ShipmentsSummaryData,
  TransfersSummaryData
} from '@/lib/kpi/summary-metrics'
import { queryKeys } from '@/lib/query-keys'
import { unwrapResponse } from '@/lib/unwrap-response'
import { keepPreviousData, QueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { toast } from 'sonner'

export type GetAllShipmentsResponse = GetShipmentDto[]
export type GetOneShipmentResponse = GetShipmentDto
export type UpdateShipmentDto = OrvalUpdateShipmentDto
export type UpdateShipmentStatusDto = OrvalUpdateShipmentStatusDto
export type CreateShipmentDto = OrvalCreateShipmentDto
export type ShipmentStatus = GetShipmentDto['status']

export type UpdateShipmentResponse = GetShipmentDto
export type CreateShipmentResponse = GetShipmentDto

/** Uma página (busca, filtros e ordenação no banco). */
export function useShipmentsPage(
  params: GetShipmentsPageParams,
  enabled = true
) {
  const result = useGetShipmentsPageRaw(params, {
    query: {
      enabled,
      // Sob a chave do recurso: toda invalidação recarrega as páginas.
      queryKey: [...queryKeys.shipments.all(), 'page', params],
      placeholderData: keepPreviousData,
      staleTime: 30 * 1000
    }
  })
  return {
    ...result,
    data: unwrapResponse<ShipmentPageResponseDto>(result.data)
  }
}

export function useGetShipments() {
  const result = useGetAllShipmentsRaw({
    query: { queryKey: queryKeys.shipments.all(), staleTime: 5 * 60 * 1000 }
  })
  return {
    ...result,
    data: unwrapResponse<GetShipmentDto[]>(result.data)
  }
}

export function useUpdateShipment(queryClient: QueryClient) {
  const t = useTranslations('HookFeedback.shipments')

  const mutation = useUpdateShipmentRaw({
    mutation: {
      onSuccess: async () => {
        toast.success(t('updateSuccess'))
        await Promise.all([
          queryClient.invalidateQueries({
            queryKey: queryKeys.shipments.all()
          }),
          queryClient.invalidateQueries({
            queryKey: queryKeys.inventory.all()
          }),
          queryClient.invalidateQueries({
            queryKey: queryKeys.products.available()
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
    mutate: ({ dto, id }: { dto: UpdateShipmentDto; id: string }) =>
      mutation.mutate({ id, data: dto }),
    mutateAsync: ({ dto, id }: { dto: UpdateShipmentDto; id: string }) =>
      mutation.mutateAsync({ id, data: dto })
  }
}

export function useDeleteShipment(queryClient: QueryClient) {
  const t = useTranslations('HookFeedback.shipments')

  const mutation = useDeleteShipmentRaw({
    mutation: {
      onSuccess: async () => {
        toast.success(t('deleteSuccess'))
        await Promise.all([
          queryClient.invalidateQueries({
            queryKey: queryKeys.shipments.all()
          }),
          queryClient.invalidateQueries({
            queryKey: queryKeys.inventory.all()
          }),
          queryClient.invalidateQueries({
            queryKey: queryKeys.products.available()
          })
        ])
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

export function useCreateShipment(queryClient: QueryClient) {
  const t = useTranslations('HookFeedback.shipments')

  const mutation = useCreateShipmentRaw({
    mutation: {
      onSuccess: async () => {
        toast.success(t('createSuccess'))
        await Promise.all([
          queryClient.invalidateQueries({
            queryKey: queryKeys.shipments.all()
          }),
          queryClient.invalidateQueries({
            queryKey: queryKeys.inventory.all()
          }),
          queryClient.invalidateQueries({
            queryKey: queryKeys.products.available()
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
    mutate: (data: CreateShipmentDto) => mutation.mutate({ data }),
    mutateAsync: (data: CreateShipmentDto) => mutation.mutateAsync({ data })
  }
}

export function useUpdateShipmentStatus(queryClient: QueryClient) {
  const t = useTranslations('HookFeedback.shipments')

  const mutation = useUpdateShipmentStatusRaw({
    mutation: {
      onSuccess: async () => {
        toast.success(t('updateStatusSuccess'))
        await Promise.all([
          queryClient.invalidateQueries({
            queryKey: queryKeys.shipments.all()
          }),
          queryClient.invalidateQueries({
            queryKey: queryKeys.inventory.all()
          }),
          queryClient.invalidateQueries({
            queryKey: queryKeys.products.available()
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
    mutate: ({ id, dto }: { id: string; dto: UpdateShipmentStatusDto }) =>
      mutation.mutate({ id, data: dto }),
    mutateAsync: ({ id, dto }: { id: string; dto: UpdateShipmentStatusDto }) =>
      mutation.mutateAsync({ id, data: dto })
  }
}

type LogisticsSummaryData = {
  shipments: ShipmentsSummaryData
  returns: ReturnsSummaryData
  transfers: TransfersSummaryData
}

/**
 * Romaneios, devoluções e transferências agregados no banco, para os KPIs de
 * logística. Sob a chave de estoque: toda mutação desses três recursos já a
 * invalida.
 */
export function useLogisticsSummary(enabled = true) {
  const result = useGetLogisticsSummaryRaw({
    query: {
      enabled,
      queryKey: [...queryKeys.inventory.all(), 'logistics-summary'],
      staleTime: 60 * 1000
    }
  })
  return { ...result, data: unwrapResponse<LogisticsSummaryData>(result.data) }
}
