import {
  useGetAllOwnershipTransfers as useGetAllOwnershipTransfersRaw,
  useGetOwnershipTransfersPage as useGetOwnershipTransfersPageRaw,
  useCreateOwnershipTransfer as useCreateOwnershipTransferRaw,
  useDeleteOwnershipTransfer as useDeleteOwnershipTransferRaw,
  useDecideOwnershipTransferItems as useDecideOwnershipTransferItemsRaw,
  useCancelOwnershipTransfer as useCancelOwnershipTransferRaw,
  useUpdateOwnershipTransferStatus as useUpdateOwnershipTransferStatusRaw
} from '@/api/ownership-transfers/ownership-transfers'
import type {
  GetOwnershipTransfersPageParams,
  OwnershipTransferPageResponseDto,
  OwnershipTransferWithSerialDto,
  CreateOwnershipTransferDto as OrvalCreateTransferDto,
  DecideItemsDto as OrvalDecideItemsDto,
  UpdateOwnershipTransferStatusDto as OrvalUpdateTransferStatusDto
} from '@/api/model'
import { queryKeys } from '@/lib/query-keys'
import { unwrapResponse } from '@/lib/unwrap-response'
import { keepPreviousData, QueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { toast } from 'sonner'

export type CreateTransferDto = OrvalCreateTransferDto
export type DecideTransferItemsDto = OrvalDecideItemsDto
export type UpdateTransferStatusDto = OrvalUpdateTransferStatusDto
export type UpdateOwnershipTransferStatusDto = OrvalUpdateTransferStatusDto

/** Uma página (busca, filtros e ordenação no banco). */
export function useTransfersPage(
  params: GetOwnershipTransfersPageParams,
  enabled = true
) {
  const result = useGetOwnershipTransfersPageRaw(params, {
    query: {
      enabled,
      // Sob a chave do recurso: toda invalidação recarrega as páginas.
      queryKey: [...queryKeys.transfers.all(), 'page', params],
      placeholderData: keepPreviousData,
      staleTime: 30 * 1000
    }
  })
  return {
    ...result,
    data: unwrapResponse<OwnershipTransferPageResponseDto>(result.data)
  }
}

export function useGetTransfers() {
  const result = useGetAllOwnershipTransfersRaw({
    query: { queryKey: queryKeys.transfers.all(), staleTime: 5 * 60 * 1000 }
  })
  return {
    ...result,
    data: unwrapResponse<OwnershipTransferWithSerialDto[]>(result.data)
  }
}

export function useCreateTransfer(queryClient: QueryClient) {
  const t = useTranslations('HookFeedback.transfers')

  const mutation = useCreateOwnershipTransferRaw({
    mutation: {
      onSuccess: async () => {
        toast.success(t('createSuccess'))
        await Promise.all([
          queryClient.invalidateQueries({
            queryKey: queryKeys.transfers.all()
          }),
          queryClient.invalidateQueries({ queryKey: queryKeys.inventory.all() })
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
    mutate: (data: CreateTransferDto) => mutation.mutate({ data }),
    mutateAsync: (data: CreateTransferDto) => mutation.mutateAsync({ data })
  }
}

export function useDeleteTransfer(queryClient: QueryClient) {
  const t = useTranslations('HookFeedback.transfers')

  const mutation = useDeleteOwnershipTransferRaw({
    mutation: {
      onSuccess: async () => {
        toast.success(t('deleteSuccess'))
        await Promise.all([
          queryClient.invalidateQueries({
            queryKey: queryKeys.transfers.all()
          }),
          queryClient.invalidateQueries({ queryKey: queryKeys.inventory.all() })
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
    mutate: (transferId: string) => mutation.mutate({ id: transferId }),
    mutateAsync: (transferId: string) =>
      mutation.mutateAsync({ id: transferId })
  }
}

function useInvalidateTransfers(queryClient: QueryClient) {
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: queryKeys.transfers.all() }),
      queryClient.invalidateQueries({ queryKey: queryKeys.inventory.all() })
    ])
}

/** Aceitar, recusar ou cancelar peças (as regras de quem pode o quê são do servidor). */
export function useDecideTransferItems(queryClient: QueryClient) {
  const t = useTranslations('HookFeedback.transfers')
  const invalidate = useInvalidateTransfers(queryClient)

  const mutation = useDecideOwnershipTransferItemsRaw({
    mutation: {
      onSuccess: async () => {
        toast.success(t('decideSuccess'))
        await invalidate()
      },
      onError: (e: Error) => {
        toast.error(
          t('decideError', { message: e.message || t('unexpectedError') })
        )
      }
    }
  })

  return {
    ...mutation,
    mutate: ({ id, dto }: { id: string; dto: DecideTransferItemsDto }) =>
      mutation.mutate({ id, data: dto }),
    mutateAsync: ({ id, dto }: { id: string; dto: DecideTransferItemsDto }) =>
      mutation.mutateAsync({ id, data: dto })
  }
}

/** Cancela o registro inteiro (a criadora ou a administradora). */
export function useCancelTransfer(queryClient: QueryClient) {
  const t = useTranslations('HookFeedback.transfers')
  const invalidate = useInvalidateTransfers(queryClient)

  const mutation = useCancelOwnershipTransferRaw({
    mutation: {
      onSuccess: async () => {
        toast.success(t('cancelSuccess'))
        await invalidate()
      },
      onError: (e: Error) => {
        toast.error(
          t('cancelError', { message: e.message || t('unexpectedError') })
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

export function useUpdateTransferStatus(queryClient: QueryClient) {
  const t = useTranslations('HookFeedback.transfers')

  const mutation = useUpdateOwnershipTransferStatusRaw({
    mutation: {
      onSuccess: async () => {
        toast.success(t('updateStatusSuccess'))
        await Promise.all([
          queryClient.invalidateQueries({
            queryKey: queryKeys.transfers.all()
          }),
          queryClient.invalidateQueries({ queryKey: queryKeys.inventory.all() })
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
    mutate: ({ id, dto }: { id: string; dto: UpdateTransferStatusDto }) =>
      mutation.mutate({ id, data: dto }),
    mutateAsync: ({ id, dto }: { id: string; dto: UpdateTransferStatusDto }) =>
      mutation.mutateAsync({ id, data: dto })
  }
}
