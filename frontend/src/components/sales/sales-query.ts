import type { DataTableServerQuery } from '@/components/data-table/data-table'
import type { GetSalesPageParams } from '@/api/model'

type Status = NonNullable<GetSalesPageParams['status']>[number]
type Method = NonNullable<GetSalesPageParams['paymentMethod']>[number]

const STATUSES: Status[] = [
  'PENDING',
  'INSTALLMENTS_PENDING',
  'INSTALLMENTS_OVERDUE',
  'INSTALLMENTS_PAID',
  'CONFIRMED',
  'CANCELLED'
]
const METHODS: Method[] = ['CASH', 'PIX', 'DEBIT', 'CREDIT', 'EXCHANGE']

/** Cada aba equivale a um grupo de status no servidor. */
export const SALE_VIEW_STATUSES: Record<string, Status[]> = {
  pending: ['PENDING'],
  'open-installments': ['INSTALLMENTS_PENDING', 'INSTALLMENTS_OVERDUE'],
  overdue: ['INSTALLMENTS_OVERDUE'],
  settled: ['INSTALLMENTS_PAID', 'CONFIRMED'],
  cancelled: ['CANCELLED']
}

/** id da coluna na tabela → campo aceito pelo `sort` da API. */
export const SALE_SORT_MAP: Record<string, string> = {
  saleDate: 'saleDate',
  total: 'totalAmount',
  status: 'status',
  paymentMethod: 'paymentMethod',
  customerName: 'customerName',
  resellerName: 'resellerName'
}

const asList = (value: unknown): string[] | undefined => {
  if (!Array.isArray(value)) return undefined
  const list = value.map(String).filter(Boolean)
  return list.length ? list : undefined
}

/** Traduz o estado da `DataTable` (modo servidor) em parâmetros de `GET /sales/page`. */
export function toSalesPageParams(
  query: DataTableServerQuery
): GetSalesPageParams {
  const params: GetSalesPageParams = {
    page: query.pageIndex + 1,
    limit: query.pageSize
  }

  const search = query.globalFilter?.trim()
  if (search) params.search = search.slice(0, 80)

  const sort = query.sorting.find((entry) => SALE_SORT_MAP[entry.id])
  if (sort) {
    params.sort = `${SALE_SORT_MAP[sort.id]}:${sort.desc ? 'desc' : 'asc'}`
  }

  const filter = (id: string) =>
    query.columnFilters.find((entry) => entry.id === id)?.value

  const viewStatus = query.viewId ? SALE_VIEW_STATUSES[query.viewId] : undefined
  const columnStatus = asList(filter('status'))?.filter((s) =>
    STATUSES.includes(s as Status)
  ) as Status[] | undefined
  const status = viewStatus ?? columnStatus
  if (status?.length) params.status = status

  const methods = asList(filter('paymentMethod'))?.filter((m) =>
    METHODS.includes(m as Method)
  ) as Method[] | undefined
  if (methods?.length) params.paymentMethod = methods

  const resellerId = asList(filter('resellerName'))
  if (resellerId) params.resellerId = resellerId

  const total = filter('total') as [number?, number?] | undefined
  if (total?.[0] != null) params.minTotal = total[0]
  if (total?.[1] != null) params.maxTotal = total[1]

  const date = filter('saleDate') as { from?: string; to?: string } | undefined
  if (date?.from) params.soldFrom = date.from
  if (date?.to) params.soldTo = date.to

  return params
}
