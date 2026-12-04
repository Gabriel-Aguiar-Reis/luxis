import { ObjectLiteral, SelectQueryBuilder } from 'typeorm'

export type PageResult<D> = {
  items: D[]
  total: number
  statusCounts: Record<string, number>
}

/** Escapa curingas do LIKE: a busca é por texto, não por padrão. */
export function likeTerm(search: string): string {
  return `%${search.replace(/[\\%_]/g, (c) => `\\${c}`)}%`
}

/** Lê `campo:asc|desc` contra uma lista branca; cai no padrão se inválido. */
export function parseSort(
  columns: Record<string, string>,
  sort: string | undefined,
  fallback: [string, 'ASC' | 'DESC']
): [string, 'ASC' | 'DESC'] {
  if (!sort) return fallback
  const [field, dir] = sort.split(':')
  const key = Object.keys(columns).find(
    (candidate) => candidate.toLowerCase() === field.toLowerCase()
  )
  if (!key) return fallback
  return [key, dir?.toLowerCase() === 'desc' ? 'DESC' : 'ASC']
}

/**
 * Executa uma consulta paginada: itens da página, total que atende aos
 * filtros e contagem por status (sem o filtro de status, para as abas).
 */
export async function runPage<E extends ObjectLiteral, D>(options: {
  /** Consulta com joins, escopo e filtros (sem status); chamada várias vezes. */
  base: () => SelectQueryBuilder<E>
  alias: string
  sortColumns: Record<string, string>
  defaultSort: [string, 'ASC' | 'DESC']
  query: { page?: number; limit?: number; sort?: string; status?: string[] }
  toDomain: (entities: E[]) => Promise<D[]> | D[]
}): Promise<PageResult<D>> {
  const { base, alias, sortColumns, defaultSort, query, toDomain } = options
  const page = query.page ?? 1
  const limit = query.limit ?? 50
  const withStatus = (qb: SelectQueryBuilder<E>) =>
    query.status?.length
      ? qb.andWhere(`${alias}.status IN (:...statuses)`, {
          statuses: query.status
        })
      : qb

  const [sortField, sortDir] = parseSort(sortColumns, query.sort, defaultSort)
  const itemsQb = withStatus(base())
    .orderBy(sortColumns[sortField], sortDir)
    .addOrderBy(`${alias}.id`, 'ASC')
    .offset((page - 1) * limit)
    .limit(limit)

  const [entities, total, counts] = await Promise.all([
    itemsQb.getMany(),
    withStatus(base()).getCount(),
    base()
      .select(`${alias}.status`, 'status')
      .addSelect('COUNT(*)', 'count')
      .groupBy(`${alias}.status`)
      .getRawMany<{ status: string; count: string }>()
  ])

  return {
    items: await toDomain(entities),
    total,
    statusCounts: Object.fromEntries(
      counts.map((row) => [row.status, Number(row.count)])
    )
  }
}
