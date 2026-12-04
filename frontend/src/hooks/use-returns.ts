import {
  useGetAllReturns as useGetAllReturnsRaw,
  useGetReturnsPage as useGetReturnsPageRaw,
  useCreateReturn as useCreateReturnRaw,
  useDeleteReturn as useDeleteReturnRaw,
  useUpdateReturn as useUpdateReturnRaw,
  useUpdateReturnStatus as useUpdateReturnStatusRaw
} from '@/api/returns/returns'
import type {
  GetReturnsPageParams,
  ReturnPageResponseDto,
  GetAllReturnDto,
  GetOneReturnDto,
  CreateReturnDto as OrvalCreateReturnDto,
  UpdateReturnDto as OrvalUpdateReturnDto,
  UpdateReturnStatusDto as OrvalUpdateReturnStatusDto
} from '@/api/model'
import { queryKeys } from '@/lib/query-keys'
import { unwrapResponse } from '@/lib/unwrap-response'
import { keepPreviousData, QueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { toast } from 'sonner'

export type GetAllReturnsResponse = GetAllReturnDto[]
export type GetOneReturnResponse = GetOneReturnDto
export type CreateReturnDto = OrvalCreateReturnDto
export type UpdateReturnDto = OrvalUpdateReturnDto
export type UpdateReturnStatusDto = OrvalUpdateReturnStatusDto

/** Uma página (busca, filtros e ordenação no banco). */
export function useReturnsPage(params: GetReturnsPageParams, enabled = true) {
  const result = useGetReturnsPageRaw(params, {
    query: {
      enabled,
      // Sob a chave do recurso: toda invalidação recarrega as páginas.
      queryKey: [...queryKeys.returns.all(), 'page', params],
      placeholderData: keepPreviousData,
      staleTime: 30 * 1000
    }
  })
  return { ...result, data: unwrapResponse<ReturnPageResponseDto>(result.data) }
}

export function useGetReturns() {
  const result = useGetAllReturnsRaw({
    query: { queryKey: queryKeys.returns.all(), staleTime: 5 * 60 * 1000 }
  })
  return {
    ...result,
    data: unwrapResponse<GetAllReturnDto[]>(result.data)
  }
}

export function useCreateReturn(queryClient: QueryClient) {
  const t = useTranslations('HookFeedback.returns')

  const mutation = useCreateReturnRaw({
    mutation: {
      onSuccess: async () => {
        toast.success(t('createSuccess'))
        await Promise.all([
          queryClient.invalidateQueries({
            queryKey: queryKeys.returns.all()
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
    mutate: (data: CreateReturnDto) => mutation.mutate({ data }),
    mutateAsync: (data: CreateReturnDto) => mutation.mutateAsync({ data })
  }
}

export function useDeleteReturn(queryClient: QueryClient) {
  const t = useTranslations('HookFeedback.returns')

  const mutation = useDeleteReturnRaw({
    mutation: {
      onSuccess: async () => {
        toast.success(t('deleteSuccess'))
        await Promise.all([
          queryClient.invalidateQueries({
            queryKey: queryKeys.returns.all()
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
    mutate: (id: string) => mutation.mutate({ id }),
    mutateAsync: (id: string) => mutation.mutateAsync({ id })
  }
}

export function useUpdateReturn(queryClient: QueryClient) {
  const t = useTranslations('HookFeedback.returns')

  const mutation = useUpdateReturnRaw({
    mutation: {
      onSuccess: async () => {
        toast.success(t('updateSuccess'))
        await Promise.all([
          queryClient.invalidateQueries({
            queryKey: queryKeys.returns.all()
          }),
          queryClient.invalidateQueries({ queryKey: queryKeys.inventory.all() })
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
    mutate: ({ id, dto }: { id: string; dto: UpdateReturnDto }) =>
      mutation.mutate({ id, data: dto }),
    mutateAsync: ({ id, dto }: { id: string; dto: UpdateReturnDto }) =>
      mutation.mutateAsync({ id, data: dto })
  }
}

export function useUpdateReturnStatus(queryClient: QueryClient) {
  const t = useTranslations('HookFeedback.returns')

  const mutation = useUpdateReturnStatusRaw({
    mutation: {
      onSuccess: async () => {
        toast.success(t('updateStatusSuccess'))
        await Promise.all([
          queryClient.invalidateQueries({
            queryKey: queryKeys.returns.all()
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
    mutate: ({ id, dto }: { id: string; dto: UpdateReturnStatusDto }) =>
      mutation.mutate({ id, data: dto }),
    mutateAsync: ({ id, dto }: { id: string; dto: UpdateReturnStatusDto }) =>
      mutation.mutateAsync({ id, data: dto })
  }
}
