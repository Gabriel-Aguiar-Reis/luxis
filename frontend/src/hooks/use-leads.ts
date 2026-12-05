import { keepPreviousData, type QueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { toast } from 'sonner'
import {
  useGetLeadKpiSummary as useGetLeadKpiSummaryRaw,
  useGetLeadsByReseller as useGetLeadsByResellerRaw
} from '@/api/admins-kpis-leads/admins-kpis-leads'
import {
  useGetLeadsPage as useGetLeadsPageRaw,
  useGetMyLeads as useGetMyLeadsRaw,
  useUpdateLeadStatus as useUpdateLeadStatusRaw
} from '@/api/leads/leads'
import type {
  AdminLeadPageDto,
  GetLeadKpiSummaryParams,
  GetLeadsByResellerParams,
  GetLeadsPageParams,
  GetMyLeadsParams,
  LeadKpiSummaryDto,
  LeadsByResellerDto,
  ResellerLeadPageDto
} from '@/api/model'
import {
  customerEntersPortfolio,
  type LeadAction,
  patchLeadStatusInCache
} from '@/lib/leads'
import { queryKeys } from '@/lib/query-keys'
import { unwrapResponse } from '@/lib/unwrap-response'

/** Leads da revendedora logada (paginado, mais novos primeiro). */
export function useMyLeads(params: GetMyLeadsParams, enabled = true) {
  const result = useGetMyLeadsRaw(params, {
    query: {
      enabled,
      queryKey: queryKeys.leads.my(params),
      placeholderData: keepPreviousData,
      staleTime: 30 * 1000
    }
  })
  return { ...result, data: unwrapResponse<ResellerLeadPageDto>(result.data) }
}

/** Uma página de leads para a administração (filtros no banco). */
export function useLeadsPage(params: GetLeadsPageParams, enabled = true) {
  const result = useGetLeadsPageRaw(params, {
    query: {
      enabled,
      queryKey: queryKeys.leads.page(params),
      placeholderData: keepPreviousData,
      staleTime: 30 * 1000
    }
  })
  return { ...result, data: unwrapResponse<AdminLeadPageDto>(result.data) }
}

export function useLeadKpiSummary(params: GetLeadKpiSummaryParams) {
  const result = useGetLeadKpiSummaryRaw(params, {
    query: {
      queryKey: queryKeys.leads.kpiSummary(params),
      staleTime: 60 * 1000
    }
  })
  return { ...result, data: unwrapResponse<LeadKpiSummaryDto>(result.data) }
}

export function useLeadsByReseller(params: GetLeadsByResellerParams) {
  const result = useGetLeadsByResellerRaw(params, {
    query: {
      queryKey: queryKeys.leads.kpiByReseller(params),
      staleTime: 60 * 1000
    }
  })
  return {
    ...result,
    data: unwrapResponse<LeadsByResellerDto[]>(result.data)
  }
}

type Snapshot = [readonly unknown[], unknown][]

/**
 * Muda o status do lead com atualização otimista: a lista já mostra o novo
 * status; se o servidor recusar, volta ao que estava (rollback). Ao contatar
 * ou vender, avisa que a cliente entrou na carteira.
 */
export function useUpdateLeadStatus(queryClient: QueryClient) {
  const t = useTranslations('Leads.toast')
  const leadsKey = queryKeys.leads.all()

  const mutation = useUpdateLeadStatusRaw<
    Error & { status?: number },
    { snapshot: Snapshot }
  >({
    mutation: {
      onMutate: async ({ id, data }) => {
        await queryClient.cancelQueries({ queryKey: leadsKey })
        const snapshot = queryClient.getQueriesData({
          queryKey: leadsKey
        }) as Snapshot
        queryClient.setQueriesData({ queryKey: leadsKey }, (old) =>
          patchLeadStatusInCache(old, id, data.status)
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
      onSettled: () => queryClient.invalidateQueries({ queryKey: leadsKey })
    }
  })

  return {
    ...mutation,
    /**
     * `portfolio` diz se o aviso "cliente entrou na carteira" cabe (por padrão
     * sim ao contatar/vender; a administração passa `false` para lead sem
     * revendedora).
     */
    mutate: (
      id: string,
      status: LeadAction,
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
