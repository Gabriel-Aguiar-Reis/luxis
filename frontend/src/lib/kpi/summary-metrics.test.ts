import { describe, expect, it } from 'vitest'
import {
  customersMetrics,
  piecesSold,
  returnsMetrics,
  revenueByReseller,
  salesMetrics,
  shipmentsMetrics,
  transfersMetrics
} from '@/lib/kpi/metrics'
import {
  customersMetricsFromFacts,
  EMPTY_SALES_SUMMARY,
  piecesSoldFromSummary,
  returnsMetricsFromSummary,
  revenueByResellerFromSummary,
  salesMetricsFromSummary,
  shipmentsMetricsFromSummary,
  transfersMetricsFromSummary
} from '@/lib/kpi/summary-metrics'

/*
 * Paridade: o mesmo conjunto de dados, calculado pelas funções que recebem os
 * registros e pelas que recebem o resumo agrupado (como o banco devolve),
 * tem que dar o mesmo resultado.
 */

const NOW = new Date(2026, 11, 15, 12, 0, 0) // 15/12/2026
const sumBy = <T>(list: T[], fn: (t: T) => number) =>
  list.reduce((a, t) => a + fn(t), 0)

function groupBy<T>(list: T[], key: (t: T) => string) {
  const map = new Map<string, T[]>()
  for (const item of list) {
    const k = key(item)
    map.set(k, [...(map.get(k) ?? []), item])
  }
  return [...map.entries()]
}

// --- Vendas ---
type Sale = {
  id: string
  customerId: string
  customerName: string
  resellerId: string
  resellerName: string
  saleDate: string
  totalAmount: string
  status: string
  numberInstallments: number
  installmentsPaid: number
  products: unknown[]
}
const sale = (o: Partial<Sale> & { id: string }): Sale => ({
  customerId: 'c1',
  customerName: 'Ana',
  resellerId: 'r1',
  resellerName: 'Marina',
  saleDate: '2026-12-03',
  totalAmount: '100.00',
  status: 'CONFIRMED',
  numberInstallments: 1,
  installmentsPaid: 0,
  products: [{}, {}],
  ...o
})
const SALES: Sale[] = [
  sale({ id: 's1', saleDate: '2026-12-03', totalAmount: '300.00' }),
  sale({
    id: 's2',
    saleDate: '2026-12-14',
    customerId: 'c2',
    resellerId: 'r2',
    resellerName: 'Julia'
  }),
  sale({ id: 's3', saleDate: '2026-12-20', totalAmount: '999.00' }), // futuro no mês
  sale({
    id: 's4',
    saleDate: '2026-11-05',
    totalAmount: '200.00',
    products: [{}]
  }),
  sale({ id: 's5', saleDate: '2026-11-25', totalAmount: '800.00' }), // fora da janela anterior
  sale({
    id: 's6',
    saleDate: '2026-10-10',
    status: 'INSTALLMENTS_OVERDUE',
    totalAmount: '400.00',
    numberInstallments: 4,
    installmentsPaid: 1
  }),
  sale({
    id: 's7',
    saleDate: '2026-09-10',
    status: 'INSTALLMENTS_PENDING',
    totalAmount: '90.00',
    numberInstallments: 3,
    installmentsPaid: 0
  }),
  sale({
    id: 's8',
    saleDate: '2026-12-01',
    status: 'PENDING',
    totalAmount: '50.00'
  }),
  sale({
    id: 's9',
    saleDate: '2026-12-02',
    status: 'CANCELLED',
    totalAmount: '70.00'
  })
]

function salesSummary(sales: Sale[]) {
  const counted = sales.filter(
    (s) => !['PENDING', 'CANCELLED'].includes(s.status)
  )
  const outstanding = (s: Sale) =>
    ['INSTALLMENTS_PENDING', 'INSTALLMENTS_OVERDUE'].includes(s.status)
      ? (Number(s.totalAmount) *
          (s.numberInstallments -
            Math.min(s.numberInstallments, s.installmentsPaid))) /
        s.numberInstallments
      : 0
  return {
    daily: groupBy(counted, (s) => s.saleDate).map(([, g]) => ({
      day: g[0].saleDate,
      count: g.length,
      totalAmount: sumBy(g, (s) => Number(s.totalAmount)).toFixed(2),
      pieces: sumBy(g, (s) => s.products.length)
    })),
    // ranking do mês corrente (sem datas futuras), como o banco devolve
    byReseller: groupBy(
      counted.filter(
        (s) => s.saleDate.startsWith('2026-12') && s.saleDate <= '2026-12-15'
      ),
      (s) => s.resellerId
    ).map(([, g]) => ({
      resellerId: g[0].resellerId,
      resellerName: g[0].resellerName,
      count: g.length,
      totalAmount: sumBy(g, (s) => Number(s.totalAmount)).toFixed(2)
    })),
    byStatus: groupBy(sales, (s) => s.status).map(([status, g]) => ({
      status,
      count: g.length,
      totalAmount: sumBy(g, (s) => Number(s.totalAmount)).toFixed(2),
      outstanding: sumBy(g, outstanding).toFixed(2),
      openCount: g.filter((s) => outstanding(s) > 0).length
    })),
    topOverdue: sales
      .filter((s) => s.status === 'INSTALLMENTS_OVERDUE')
      .map((s) => ({
        id: s.id,
        customerId: s.customerId,
        customerName: s.customerName,
        resellerName: s.resellerName,
        saleDate: s.saleDate,
        outstanding: outstanding(s).toFixed(2)
      }))
  }
}

describe('KPIs de vendas a partir do resumo', () => {
  const summary = salesSummary(SALES)

  it('vendas: faturamento, ticket, a receber, atrasadas e a confirmar', () => {
    const old = salesMetrics(SALES, NOW)
    const next = salesMetricsFromSummary(summary, NOW)
    const pick = (m: typeof old) => ({
      revenue: m.revenue,
      revenueComparison: m.revenueComparison,
      salesCount: m.salesCount,
      ticket: m.ticket,
      ticketComparison: m.ticketComparison,
      receivable: m.receivable,
      receivableCount: m.receivableCount,
      overdue: m.overdue,
      overdueCount: m.overdueCount,
      toConfirmCount: m.toConfirmCount,
      toConfirmValue: m.toConfirmValue,
      series: m.revenueSeries.map((p) => p.value)
    })
    expect(pick(next as typeof old)).toEqual(pick(old))
    expect(next.overdueList.map((o) => [o.sale.id, o.outstanding])).toEqual(
      old.overdueList.map((o) => [o.sale.id, o.outstanding])
    )
  })

  it('peças vendidas e ranking por revendedora', () => {
    expect(piecesSoldFromSummary(summary, NOW)).toEqual(piecesSold(SALES, NOW))
    expect(revenueByResellerFromSummary(summary, NOW)).toEqual(
      revenueByReseller(SALES, NOW)
    )
  })

  it('sem dados: tudo zerado, sem quebrar', () => {
    const m = salesMetricsFromSummary(EMPTY_SALES_SUMMARY, NOW)
    expect(m.revenue).toBe(0)
    expect(m.ticket).toBe(0)
    expect(m.overdueList).toEqual([])
  })
})

describe('KPIs de clientes a partir dos fatos de compra', () => {
  const customers = [
    { id: 'c1', name: 'Ana' },
    { id: 'c2', name: 'Bia' },
    { id: 'c3', name: 'Cris' },
    { id: 'c4', name: 'Duda' }
  ]
  const sales = SALES.map((s) => ({ ...s }))
  sales.push(sale({ id: 's10', customerId: 'c3', saleDate: '2026-08-01' }))
  const valid = sales.filter((s) => s.status !== 'CANCELLED')
  const byCustomer = groupBy(valid, (s) => s.customerId)
  const buyersIn = (from: string, to: string) =>
    new Set(
      valid
        .filter((s) => s.saleDate >= from && s.saleDate <= to)
        .map((s) => s.customerId)
    ).size
  const facts = {
    newThisMonth: byCustomer.filter(
      ([, g]) => g.map((s) => s.saleDate).sort()[0] >= '2026-12-01'
    ).length,
    recurring: byCustomer.filter(([, g]) => g.length >= 2).length,
    buyersThisMonth: buyersIn('2026-12-01', '2026-12-15'),
    buyersPreviousMonth: buyersIn('2026-11-01', '2026-11-15'),
    buyersByMonth: [...new Set(valid.map((s) => s.saleDate.slice(0, 7)))]
      .sort()
      .map((month) => ({
        month,
        buyers: buyersIn(`${month}-01`, `${month}-31`)
      }))
  }

  it('dá o mesmo resultado que a lista de vendas', () => {
    const old = customersMetrics(customers, sales, NOW)
    const rows = customers.map((c) => {
      const mine = valid.filter((x) => x.customerId === c.id)
      return {
        id: c.id,
        name: c.name,
        totalSpent: sumBy(mine, (x) => Number(x.totalAmount)).toFixed(2),
        lastPurchase:
          mine
            .map((x) => x.saleDate)
            .sort()
            .at(-1) ?? null
      }
    })
    const next = customersMetricsFromFacts(
      {
        total: customers.length,
        inactive: rows,
        inactiveTotal: old.inactive.length
      },
      facts,
      NOW
    )
    expect(next.inactiveCount).toBe(old.inactive.length)
    expect(next.total).toBe(old.total)
    expect(next.buyersThisMonth).toBe(old.buyersThisMonth)
    expect(next.buyersComparison).toEqual(old.buyersComparison)
    expect(next.newThisMonth).toBe(old.newThisMonth)
    expect(next.recurring).toBe(old.recurring)
    expect(next.inactive.map((c) => [c.id, c.days, c.total])).toEqual(
      old.inactive.map((c) => [c.id, c.days, c.total])
    )
    expect(next.buyersSeries.map((p) => p.value)).toEqual(
      old.buyersSeries.map((p) => p.value)
    )
  })
})

describe('KPIs de logística a partir do resumo', () => {
  const shipments = [
    {
      id: 'a',
      createdAt: '2026-12-02T15:00:00.000Z',
      status: 'PENDING',
      products: [{ salePrice: '10' }, { salePrice: '20' }]
    },
    {
      id: 'b',
      createdAt: '2026-12-10T15:00:00.000Z',
      status: 'APPROVED',
      products: [{ salePrice: '30' }]
    },
    {
      id: 'c',
      createdAt: '2026-12-05T15:00:00.000Z',
      status: 'DELIVERED',
      products: [{ salePrice: '5' }]
    },
    {
      id: 'd',
      createdAt: '2026-11-03T15:00:00.000Z',
      status: 'DELIVERED',
      products: [{ salePrice: '5' }, { salePrice: '5' }]
    },
    {
      id: 'e',
      createdAt: '2026-11-04T15:00:00.000Z',
      status: 'CANCELLED',
      products: [{ salePrice: '5' }]
    }
  ]
  const day = (iso: string) => iso.slice(0, 10)

  it('romaneios', () => {
    const summary = {
      daily: groupBy(shipments, (s) => `${day(s.createdAt)}|${s.status}`).map(
        ([, g]) => ({
          day: day(g[0].createdAt),
          status: g[0].status,
          count: g.length,
          pieces: sumBy(g, (s) => s.products.length)
        })
      ),
      byStatus: groupBy(shipments, (s) => s.status).map(([status, g]) => ({
        status,
        count: g.length,
        pieces: sumBy(g, (s) => s.products.length),
        value: sumBy(g, (s) =>
          sumBy(s.products, (p) => Number(p.salePrice))
        ).toFixed(2)
      }))
    }
    const old = shipmentsMetrics(shipments, NOW)
    const next = shipmentsMetricsFromSummary(summary, NOW)
    expect({
      ...next,
      piecesSeries: next.piecesSeries.map((p) => p.value)
    }).toEqual({
      ...old,
      piecesSeries: old.piecesSeries.map((p) => p.value)
    })
  })

  it('devoluções: recusadas e canceladas não contam como peça', () => {
    const returns = [
      {
        id: 'a',
        createdAt: '2026-12-02T15:00:00.000Z',
        status: 'PENDING',
        products: [{ status: 'PENDING' }, { status: 'REJECTED' }]
      },
      {
        id: 'b',
        createdAt: '2026-12-09T15:00:00.000Z',
        status: 'PARTIALLY_ACCEPTED',
        products: [{ status: 'ACCEPTED' }]
      },
      {
        id: 'c',
        createdAt: '2026-11-04T15:00:00.000Z',
        status: 'APPROVED',
        products: [{ status: 'ACCEPTED' }, { status: 'ACCEPTED' }]
      },
      {
        id: 'd',
        createdAt: '2026-11-06T15:00:00.000Z',
        status: 'REJECTED',
        products: [{ status: 'REJECTED' }]
      }
    ]
    const live = (r: (typeof returns)[number]) =>
      r.products.filter((p) => !['REJECTED', 'CANCELLED'].includes(p.status))
        .length
    const summary = {
      daily: groupBy(returns, (r) => `${day(r.createdAt)}|${r.status}`).map(
        ([, g]) => ({
          day: day(g[0].createdAt),
          status: g[0].status,
          count: g.length,
          pieces: sumBy(g, live)
        })
      ),
      byStatus: groupBy(returns, (r) => r.status).map(([status, g]) => ({
        status,
        count: g.length,
        pieces: sumBy(g, live)
      }))
    }
    const old = returnsMetrics(returns, NOW)
    const next = returnsMetricsFromSummary(summary, NOW)
    expect({
      ...next,
      piecesSeries: next.piecesSeries.map((p) => p.value)
    }).toEqual({
      ...old,
      piecesSeries: old.piecesSeries.map((p) => p.value)
    })
  })

  it('transferências: só vale o que foi de fato transferido; recebidas e enviadas por mim', () => {
    const transfers = [
      {
        id: 'a',
        transferDate: '2026-12-03',
        status: 'FINISHED',
        fromResellerId: 'me',
        toResellerId: 'r2',
        products: [
          { status: 'DONE', salePrice: '10' },
          { status: 'REJECTED', salePrice: '99' }
        ]
      },
      {
        id: 'b',
        transferDate: '2026-12-11',
        status: 'FINISHED',
        fromResellerId: 'r2',
        toResellerId: 'me',
        products: [{ status: 'DONE', salePrice: '20' }]
      },
      {
        id: 'c',
        transferDate: '2026-11-04',
        status: 'FINISHED',
        fromResellerId: 'r2',
        toResellerId: 'me',
        products: [{ status: 'DONE', salePrice: '5' }]
      },
      {
        id: 'd',
        transferDate: '2026-12-12',
        status: 'PENDING',
        fromResellerId: 'r2',
        toResellerId: 'me',
        products: [{ status: 'PENDING', salePrice: '5' }]
      },
      {
        id: 'e',
        transferDate: '2026-12-12',
        status: 'PARTIALLY_ACCEPTED',
        fromResellerId: 'me',
        toResellerId: 'r3',
        products: [{ status: 'PENDING', salePrice: '5' }]
      }
    ]
    const value = (t: (typeof transfers)[number]) =>
      sumBy(
        t.products.filter((p) => p.status === 'DONE'),
        (p) => Number(p.salePrice)
      )
    const summary = {
      daily: groupBy(transfers, (t) => `${t.transferDate}|${t.status}`).map(
        ([, g]) => ({
          day: g[0].transferDate,
          status: g[0].status,
          count: g.length,
          value: sumBy(g, value).toFixed(2)
        })
      ),
      byStatus: groupBy(
        transfers,
        (t) => `${t.status}|${t.fromResellerId}|${t.toResellerId}`
      ).map(([, g]) => ({
        status: g[0].status,
        fromResellerId: g[0].fromResellerId,
        toResellerId: g[0].toResellerId,
        count: g.length
      }))
    }
    const old = transfersMetrics(transfers, NOW, 'me')
    const next = transfersMetricsFromSummary(summary, NOW, 'me')
    expect({
      ...next,
      finishedSeries: next.finishedSeries.map((p) => p.value)
    }).toEqual({
      ...old,
      finishedSeries: old.finishedSeries.map((p) => p.value)
    })
  })
})
