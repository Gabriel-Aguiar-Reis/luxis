import {
  useGetAllReturns as useGetAllReturnsRaw,
  useGetReturnsPage as useGetReturnsPageRaw,
  useCreateReturn as useCreateReturnRaw,
  useDeleteReturn as useDeleteReturnRaw,
  useDecideReturnItems as useDecideReturnItemsRaw,
  useCancelReturn as useCancelReturnRaw,
  useGetReturnContestations as useGetReturnContestationsRaw,
  useCreateReturnContestation as useCreateReturnContestationRaw,
  useResolveReturnContestation as useResolveReturnContestationRaw,
  useUpdateReturnStatus as useUpdateReturnStatusRaw
} from '@/api/returns/returns'
import type {
  GetReturnsPageParams,
  ReturnContestationDto,
  ReturnPageResponseDto,
  GetAllReturnDto,
  CreateReturnDto as OrvalCreateReturnDto,
  DecideItemsDto as OrvalDecideItemsDto,
  UpdateReturnStatusDto as OrvalUpdateReturnStatusDto
} from '@/api/model'
import { queryKeys } from '@/lib/query-keys'
import { unwrapResponse } from '@/lib/unwrap-response'
import { keepPreviousData, QueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { toast } from 'sonner'

export type GetAllReturnsResponse = GetAllReturnDto[]
export type GetOneReturnResponse = GetAllReturnDto
export type CreateReturnDto = OrvalCreateReturnDto
export type DecideReturnItemsDto = OrvalDecideItemsDto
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

function useInvalidateReturns(queryClient: QueryClient) {
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: queryKeys.returns.all() }),
      queryClient.invalidateQueries({ queryKey: queryKeys.inventory.all() })
    ])
}

/** Aceitar, recusar ou cancelar peças (as regras de quem pode o quê são do servidor). */
export function useDecideReturnItems(queryClient: QueryClient) {
  const t = useTranslations('HookFeedback.returns')
  const invalidate = useInvalidateReturns(queryClient)

  const mutation = useDecideReturnItemsRaw({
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
    mutate: ({ id, dto }: { id: string; dto: DecideReturnItemsDto }) =>
      mutation.mutate({ id, data: dto }),
    mutateAsync: ({ id, dto }: { id: string; dto: DecideReturnItemsDto }) =>
      mutation.mutateAsync({ id, data: dto })
  }
}

/** Cancela o registro inteiro (a criadora ou a administradora). */
export function useCancelReturn(queryClient: QueryClient) {
  const t = useTranslations('HookFeedback.returns')
  const invalidate = useInvalidateReturns(queryClient)

  const mutation = useCancelReturnRaw({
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

/** Contestações de devolução feita: a equipe vê todas, a revendedora as próprias. */
export function useReturnContestations(enabled = true) {
  const result = useGetReturnContestationsRaw(
    {},
    {
      query: {
        enabled,
        queryKey: [...queryKeys.returns.all(), 'contestations'],
        staleTime: 30 * 1000
      }
    }
  )
  return {
    ...result,
    data: unwrapResponse<ReturnContestationDto[]>(result.data)
  }
}

export function useCreateReturnContestation(queryClient: QueryClient) {
  const t = useTranslations('HookFeedback.returns')
  const mutation = useCreateReturnContestationRaw({
    mutation: {
      onSuccess: async () => {
        toast.success(t('contestSuccess'))
        await queryClient.invalidateQueries({
          queryKey: queryKeys.returns.all()
        })
      },
      onError: (e: Error) => {
        toast.error(
          t('contestError', { message: e.message || t('unexpectedError') })
        )
      }
    }
  })
  return {
    ...mutation,
    mutate: (id: string, reason: string) =>
      mutation.mutate({ id, data: { reason } })
  }
}

export function useResolveReturnContestation(queryClient: QueryClient) {
  const t = useTranslations('HookFeedback.returns')
  const mutation = useResolveReturnContestationRaw({
    mutation: {
      onSuccess: async () => {
        toast.success(t('resolveSuccess'))
        await queryClient.invalidateQueries({
          queryKey: queryKeys.returns.all()
        })
      },
      onError: (e: Error) => {
        toast.error(
          t('resolveError', { message: e.message || t('unexpectedError') })
        )
      }
    }
  })
  return {
    ...mutation,
    mutate: (id: string, note?: string) =>
      mutation.mutate({ id, data: { note: note?.trim() || undefined } })
  }
}
