'use client'

import { useCallback, useMemo, useState } from 'react'
import type {
  DataTableServer,
  DataTableServerQuery
} from '@/components/data-table/data-table'

type PageLike<T> = {
  items: T[]
  total: number
  statusCounts?: Record<string, number>
}

const EMPTY: never[] = []
const NO_STATUSES: readonly string[] = []

/**
 * Liga uma `DataTable` em modo servidor a uma consulta paginada: guarda o
 * estado da tabela, traduz em parâmetros, busca a página e monta o `server`
 * (total, contagens por aba). As abas são os status, com id em minúsculas.
 */
export function useServerPage<T, P>({
  translate,
  initial,
  usePage,
  statuses = NO_STATUSES
}: {
  /** Estável (função de módulo): traduz o estado da tabela em parâmetros. */
  translate: (query: DataTableServerQuery) => P
  initial: P
  usePage: (
    params: P,
    enabled: boolean
  ) => {
    data?: PageLike<T>
    isLoading: boolean
    isFetching: boolean
  }
  /** Abas por status (omita se a lista não tem abas). */
  statuses?: readonly string[]
}) {
  const [query, setQuery] = useState<DataTableServerQuery>()
  const onQueryChange = useCallback(
    (next: DataTableServerQuery) => setQuery(next),
    []
  )
  const params = useMemo(
    () => (query ? translate(query) : initial),
    [query, translate, initial]
  )
  const { data: page, isLoading, isFetching } = usePage(params, !!query)

  const server = useMemo<DataTableServer>(() => {
    const counts = page?.statusCounts ?? {}
    return {
      total: page?.total ?? 0,
      fetching: isFetching,
      onQueryChange,
      viewCounts: statuses.length
        ? {
            all: statuses.reduce(
              (sum, status) => sum + (counts[status] ?? 0),
              0
            ),
            ...Object.fromEntries(
              statuses.map((status) => [
                status.toLowerCase(),
                counts[status] ?? 0
              ])
            )
          }
        : undefined
    }
  }, [page, isFetching, onQueryChange, statuses])

  return {
    items: page?.items ?? (EMPTY as T[]),
    server,
    // `!query`: a 1ª consulta só nasce depois que a tabela monta.
    isLoading: isLoading || !query
  }
}
