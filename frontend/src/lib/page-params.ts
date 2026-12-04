import type { DataTableServerQuery } from '@/components/data-table/data-table'
import type {
  GetBatchesPageParams,
  GetCustomersPageParams,
  GetOwnershipTransfersPageParams,
  GetReturnsPageParams,
  GetShipmentsPageParams,
  GetUsersPageParams
} from '@/api/model'

const asList = (value: unknown): string[] | undefined => {
  if (!Array.isArray(value)) return undefined
  const list = value.map(String).filter(Boolean)
  return list.length ? list : undefined
}

type Range = { from?: string; to?: string } | undefined

/** Parte comum: página (base 1), tamanho, busca (máx. 80) e ordenação mapeada. */
function baseParams(
  query: DataTableServerQuery,
  sortMap: Record<string, string>
) {
  const params: {
    page: number
    limit: number
    search?: string
    sort?: string
  } = { page: query.pageIndex + 1, limit: query.pageSize }
  const search = query.globalFilter?.trim()
  if (search) params.search = search.slice(0, 80)
  const sort = query.sorting.find((entry) => sortMap[entry.id])
  if (sort) {
    params.sort = `${sortMap[sort.id]}:${sort.desc ? 'desc' : 'asc'}`
  }
  return params
}

/** A aba (id = status em minúsculas) vence o filtro de coluna; valores inválidos caem fora. */
function statusOf<S extends string>(
  query: DataTableServerQuery,
  allowed: readonly S[]
): S[] | undefined {
  const fromView = allowed.find((s) => s.toLowerCase() === query.viewId)
  if (fromView) return [fromView]
  const fromColumn = asList(
    query.columnFilters.find((entry) => entry.id === 'status')?.value
  )?.filter((s): s is S => (allowed as readonly string[]).includes(s))
  return fromColumn?.length ? fromColumn : undefined
}

const filterOf = (query: DataTableServerQuery, id: string) =>
  query.columnFilters.find((entry) => entry.id === id)?.value

const SHIPMENT_STATUSES = [
  'PENDING',
  'APPROVED',
  'DELIVERED',
  'CANCELLED'
] as const
export const RETURN_STATUSES = [
  'PENDING',
  'APPROVED',
  'PARTIALLY_ACCEPTED',
  'REJECTED',
  'RETURNED',
  'CANCELLED'
] as const
export const TRANSFER_STATUSES = [
  'PENDING',
  'APPROVED',
  'PARTIALLY_ACCEPTED',
  'REJECTED',
  'FINISHED',
  'CANCELLED'
] as const

export const SHIPMENT_SORT_MAP = {
  createdAt: 'createdAt',
  status: 'status',
  resellerName: 'resellerName',
  itemCount: 'itemCount'
}

export const RETURN_SORT_MAP = SHIPMENT_SORT_MAP

export const TRANSFER_SORT_MAP = {
  transferDate: 'transferDate',
  status: 'status',
  fromResellerName: 'fromResellerName',
  toResellerName: 'toResellerName'
}

export function toShipmentsPageParams(
  query: DataTableServerQuery
): GetShipmentsPageParams {
  const params: GetShipmentsPageParams = baseParams(query, SHIPMENT_SORT_MAP)
  const status = statusOf(query, SHIPMENT_STATUSES)
  if (status) params.status = status
  const resellerId = asList(filterOf(query, 'resellerName'))
  if (resellerId) params.resellerId = resellerId
  const date = filterOf(query, 'createdAt') as Range
  if (date?.from) params.createdFrom = date.from
  if (date?.to) params.createdTo = date.to
  return params
}

export function toReturnsPageParams(
  query: DataTableServerQuery
): GetReturnsPageParams {
  const params: GetReturnsPageParams = baseParams(query, RETURN_SORT_MAP)
  const status = statusOf(query, RETURN_STATUSES)
  if (status) params.status = status
  const resellerId = asList(filterOf(query, 'resellerName'))
  if (resellerId) params.resellerId = resellerId
  const date = filterOf(query, 'createdAt') as Range
  if (date?.from) params.createdFrom = date.from
  if (date?.to) params.createdTo = date.to
  return params
}

export function toTransfersPageParams(
  query: DataTableServerQuery
): GetOwnershipTransfersPageParams {
  const params: GetOwnershipTransfersPageParams = baseParams(
    query,
    TRANSFER_SORT_MAP
  )
  const status = statusOf(query, TRANSFER_STATUSES)
  if (status) params.status = status
  const from = asList(filterOf(query, 'fromResellerName'))
  if (from) params.fromResellerId = from
  const to = asList(filterOf(query, 'toResellerName'))
  if (to) params.toResellerId = to
  const date = filterOf(query, 'transferDate') as Range
  if (date?.from) params.transferredFrom = date.from
  if (date?.to) params.transferredTo = date.to
  return params
}

const USER_STATUSES = ['PENDING', 'ACTIVE', 'DISABLED'] as const
const USER_ROLES = ['ADMIN', 'ASSISTANT', 'RESELLER', 'UNASSIGNED'] as const

export const USER_SORT_MAP = {
  fullName: 'fullName',
  email: 'email',
  phone: 'phone',
  role: 'role',
  status: 'status'
}

export function toUsersPageParams(
  query: DataTableServerQuery
): GetUsersPageParams {
  const params: GetUsersPageParams = baseParams(query, USER_SORT_MAP)
  const status = statusOf(query, USER_STATUSES)
  if (status) params.status = status
  const roles = asList(filterOf(query, 'role'))?.filter((r) =>
    (USER_ROLES as readonly string[]).includes(r)
  ) as GetUsersPageParams['role']
  if (roles?.length) params.role = roles
  return params
}

export const CUSTOMER_SORT_MAP = {
  name: 'name',
  phone: 'phone',
  purchaseCount: 'purchaseCount',
  totalSpent: 'totalSpent',
  lastPurchase: 'lastPurchase'
}

export function toCustomersPageParams(
  query: DataTableServerQuery
): GetCustomersPageParams {
  const params: GetCustomersPageParams = baseParams(query, CUSTOMER_SORT_MAP)
  const purchases = filterOf(query, 'purchaseCount') as
    | [number?, number?]
    | undefined
  if (purchases?.[0] != null) params.minPurchases = purchases[0]
  if (purchases?.[1] != null) params.maxPurchases = purchases[1]
  const spent = filterOf(query, 'totalSpent') as [number?, number?] | undefined
  if (spent?.[0] != null) params.minSpent = spent[0]
  if (spent?.[1] != null) params.maxSpent = spent[1]
  const last = filterOf(query, 'lastPurchase') as Range
  if (last?.from) params.lastPurchaseFrom = last.from
  if (last?.to) params.lastPurchaseTo = last.to
  return params
}

export const BATCH_SORT_MAP = {
  arrivalDate: 'arrivalDate',
  supplierName: 'supplierName',
  totalItems: 'totalItems',
  cost: 'totalCost'
}

export function toBatchesPageParams(
  query: DataTableServerQuery
): GetBatchesPageParams {
  const params: GetBatchesPageParams = baseParams(query, BATCH_SORT_MAP)
  const arrival = filterOf(query, 'arrivalDate') as Range
  if (arrival?.from) params.arrivalFrom = arrival.from
  if (arrival?.to) params.arrivalTo = arrival.to
  return params
}
