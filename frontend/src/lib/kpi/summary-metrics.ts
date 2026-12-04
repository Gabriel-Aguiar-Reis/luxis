/*
 * KPIs calculados a partir dos resumos agregados no banco (por dia nos
 * últimos 6 meses e por status), no lugar das listas inteiras. Devolvem o
 * mesmo formato das funções de `metrics.ts`, então as telas não mudam.
 */
import {
  amount,
  compare,
  inWindow,
  monthlySeries,
  monthWindows,
  type SaleLike,
  text,
  toDate,
  daysBetween,
  type Ranked,
  type Window
} from '@/lib/kpi/metrics'

const sum = <T>(list: T[], fn: (item: T) => number) =>
  list.reduce((acc, item) => acc + fn(item), 0)

type Daily = { day: string }
const inside = <T extends Daily>(rows: T[], window: Window) =>
  rows.filter((row) => inWindow(row.day, window))

const series = <T extends Daily>(
  rows: T[],
  now: Date,
  value: (row: T) => number
) =>
  monthlySeries(
    rows.map((r) => ({ date: r.day, value: value(r) })),
    now
  )

// --- Vendas ----------------------------------------------------------------

export type SaleDailyRow = {
  day: string
  count: number
  totalAmount: string
  pieces: number
}
export type SaleResellerRow = {
  resellerId: string
  resellerName: string
  count: number
  totalAmount: string
}
export type SaleStatusRow = {
  status: string
  count: number
  totalAmount: string
  outstanding: string
  openCount: number
}
export type SaleOverdueItem = {
  id: string
  customerId: string | null
  customerName: string
  resellerName: string
  saleDate: string
  outstanding: string
}
export type SalesSummaryData = {
  daily: SaleDailyRow[]
  byReseller: SaleResellerRow[]
  byStatus: SaleStatusRow[]
  topOverdue: SaleOverdueItem[]
}

export const EMPTY_SALES_SUMMARY: SalesSummaryData = {
  daily: [],
  byReseller: [],
  byStatus: [],
  topOverdue: []
}

const OPEN = new Set(['INSTALLMENTS_PENDING', 'INSTALLMENTS_OVERDUE'])

export function salesMetricsFromSummary(data: SalesSummaryData, now: Date) {
  const { current, previous } = monthWindows(now)
  const total = (rows: SaleDailyRow[]) =>
    sum(rows, (r) => amount(r.totalAmount))
  const count = (rows: SaleDailyRow[]) => sum(rows, (r) => r.count)
  const inCurrent = inside(data.daily, current)
  const inPrevious = inside(data.daily, previous)
  const revenue = total(inCurrent)
  const revenuePrevious = total(inPrevious)
  const ticket = count(inCurrent) ? revenue / count(inCurrent) : 0
  const ticketPrevious = count(inPrevious)
    ? revenuePrevious / count(inPrevious)
    : 0
  const open = data.byStatus.filter((r) => OPEN.has(r.status))
  const overdue = data.byStatus.find((r) => r.status === 'INSTALLMENTS_OVERDUE')
  const toConfirm = data.byStatus.find((r) => r.status === 'PENDING')
  return {
    revenue,
    revenueComparison: compare(revenue, revenuePrevious),
    salesCount: count(inCurrent),
    ticket,
    ticketComparison: compare(ticket, ticketPrevious),
    receivable: sum(open, (r) => amount(r.outstanding)),
    receivableCount: sum(open, (r) => r.openCount),
    overdue: amount(overdue?.outstanding),
    overdueCount: overdue?.openCount ?? 0,
    toConfirmCount: toConfirm?.count ?? 0,
    toConfirmValue: amount(toConfirm?.totalAmount),
    revenueSeries: series(data.daily, now, (r) => amount(r.totalAmount)),
    overdueList: data.topOverdue.map((item) => ({
      sale: {
        id: item.id,
        customerId: item.customerId ?? '',
        customerName: item.customerName,
        resellerName: item.resellerName,
        saleDate: item.saleDate,
        totalAmount: '0',
        status: 'INSTALLMENTS_OVERDUE'
      } satisfies SaleLike,
      outstanding: amount(item.outstanding)
    }))
  }
}

export function piecesSoldFromSummary(data: SalesSummaryData, now: Date) {
  const { current, previous } = monthWindows(now)
  const pieces = (window: Window) =>
    sum(inside(data.daily, window), (r) => r.pieces)
  const value = pieces(current)
  return { value, comparison: compare(value, pieces(previous)) }
}

/** Ranking do mês corrente, já agrupado e ordenado pelo banco. */
export function revenueByResellerFromSummary(
  data: SalesSummaryData,
  _now?: Date
): Ranked[] {
  return data.byReseller
    .map((row) => ({
      id: row.resellerId,
      label: row.resellerName,
      value: amount(row.totalAmount),
      count: row.count
    }))
    .sort((a, b) => b.value - a.value || b.count - a.count)
}

// --- Clientes --------------------------------------------------------------

export const EMPTY_CUSTOMER_FACTS: CustomerFactsData = {
  newThisMonth: 0,
  recurring: 0,
  buyersThisMonth: 0,
  buyersPreviousMonth: 0,
  buyersByMonth: []
}

export type CustomerFactsData = {
  newThisMonth: number
  recurring: number
  buyersThisMonth: number
  buyersPreviousMonth: number
  buyersByMonth: { month: string; buyers: number }[]
}

/** Cliente sem compra (ou sem compra recente) como a lista paginada devolve. */
export type InactiveCustomerRow = {
  id: string
  name: unknown
  totalSpent: string
  lastPurchase: string | null
}

export function customersMetricsFromFacts(
  input: {
    /** Total de clientes (da lista paginada). */
    total: number
    /** Clientes sem compra recente, as de maior gasto primeiro. */
    inactive: InactiveCustomerRow[]
    /** Quantas clientes estão nessa situação (a lista pode vir cortada). */
    inactiveTotal: number
  },
  facts: CustomerFactsData,
  now: Date,
  inactiveDays = 60
) {
  // Compradoras distintas por mês (cada cliente conta uma vez no mês).
  const perMonth = new Map(facts.buyersByMonth.map((m) => [m.month, m.buyers]))
  const buyersSeries = monthlySeries([], now).map((point) => ({
    ...point,
    value:
      perMonth.get(
        `${point.month.getFullYear()}-${String(point.month.getMonth() + 1).padStart(2, '0')}`
      ) ?? 0
  }))

  const inactive = input.inactive
    .map((c) => {
      const last = c.lastPurchase ? toDate(c.lastPurchase) : undefined
      return {
        id: c.id,
        label: text(c.name),
        lastPurchase: last,
        days: last ? daysBetween(last, now) : undefined,
        total: amount(c.totalSpent)
      }
    })
    .filter((c) => c.days === undefined || c.days > inactiveDays)
    .sort((a, b) => b.total - a.total || (b.days ?? 1e9) - (a.days ?? 1e9))

  return {
    total: input.total,
    buyersThisMonth: facts.buyersThisMonth,
    buyersComparison: compare(facts.buyersThisMonth, facts.buyersPreviousMonth),
    newThisMonth: facts.newThisMonth,
    recurring: facts.recurring,
    inactive,
    inactiveCount: input.inactiveTotal,
    buyersSeries
  }
}

// --- Romaneios, devoluções e transferências ---------------------------------

export type ShipmentsSummaryData = {
  daily: { day: string; status: string; count: number; pieces: number }[]
  byStatus: { status: string; count: number; pieces: number; value: string }[]
}

export function shipmentsMetricsFromSummary(
  data: ShipmentsSummaryData,
  now: Date
) {
  const { current, previous } = monthWindows(now)
  const valid = data.daily.filter((r) => r.status !== 'CANCELLED')
  const pieces = (rows: { pieces: number }[]) => sum(rows, (r) => r.pieces)
  const status = (name: string) => data.byStatus.find((r) => r.status === name)
  const pending = status('PENDING')
  const approved = status('APPROVED')
  const piecesThisMonth = pieces(inside(valid, current))
  return {
    piecesThisMonth,
    piecesComparison: compare(piecesThisMonth, pieces(inside(valid, previous))),
    pending: pending?.count ?? 0,
    pendingPieces: pending?.pieces ?? 0,
    approved: approved?.count ?? 0,
    approvedPieces: approved?.pieces ?? 0,
    deliveredThisMonth: sum(
      inside(
        data.daily.filter((r) => r.status === 'DELIVERED'),
        current
      ),
      (r) => r.count
    ),
    openValue: amount(pending?.value) + amount(approved?.value),
    piecesSeries: series(valid, now, (r) => r.pieces)
  }
}

export type ReturnsSummaryData = {
  daily: { day: string; status: string; count: number; pieces: number }[]
  byStatus: { status: string; count: number; pieces: number }[]
}

export function returnsMetricsFromSummary(data: ReturnsSummaryData, now: Date) {
  const { current, previous } = monthWindows(now)
  const valid = data.daily.filter(
    (r) => r.status !== 'CANCELLED' && r.status !== 'REJECTED'
  )
  const pieces = (rows: { pieces: number }[]) => sum(rows, (r) => r.pieces)
  const pending = data.byStatus.filter((r) => r.status === 'PENDING')
  const approved = data.byStatus.filter(
    (r) => r.status === 'APPROVED' || r.status === 'PARTIALLY_ACCEPTED'
  )
  const piecesThisMonth = pieces(inside(valid, current))
  return {
    piecesThisMonth,
    piecesComparison: compare(piecesThisMonth, pieces(inside(valid, previous))),
    pending: sum(pending, (r) => r.count),
    pendingPieces: pieces(pending),
    approved: sum(approved, (r) => r.count),
    approvedPieces: pieces(approved),
    piecesSeries: series(valid, now, (r) => r.pieces)
  }
}

export type TransfersSummaryData = {
  daily: { day: string; status: string; count: number; value: string }[]
  byStatus: {
    status: string
    fromResellerId: string
    toResellerId: string
    count: number
  }[]
}

export function transfersMetricsFromSummary(
  data: TransfersSummaryData,
  now: Date,
  me?: string
) {
  const { current, previous } = monthWindows(now)
  const finished = data.daily.filter((r) => r.status === 'FINISHED')
  const finishedThisMonth = inside(finished, current)
  const count = (rows: { count: number }[]) => sum(rows, (r) => r.count)
  const status = (...names: string[]) =>
    data.byStatus.filter((r) => names.includes(r.status))
  const finishedAll = status('FINISHED')
  return {
    finishedThisMonth: count(finishedThisMonth),
    finishedComparison: compare(
      count(finishedThisMonth),
      count(inside(finished, previous))
    ),
    valueThisMonth: sum(finishedThisMonth, (r) => amount(r.value)),
    pending: count(status('PENDING')),
    approved: count(status('APPROVED', 'PARTIALLY_ACCEPTED')),
    received: me ? count(finishedAll.filter((r) => r.toResellerId === me)) : 0,
    sent: me ? count(finishedAll.filter((r) => r.fromResellerId === me)) : 0,
    finishedSeries: series(finished, now, (r) => r.count)
  }
}
